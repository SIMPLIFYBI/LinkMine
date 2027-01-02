import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { generateTalentAlias, getTalentAliasParts, isTalentAlias } from "@/lib/talentAliases";
import { TALENT_AVATAR_BACKGROUND_IDS } from "@/lib/talentAvatarConfig";
import { DEFAULT_TALENT_OPPORTUNITY_STATUS, TALENT_OPPORTUNITY_STATUS_VALUES } from "@/lib/talentOpportunityStatuses";

const VISIBILITY_VALUES = new Set(["public", "private"]);
const STATUS_VALUES = new Set(["draft", "pending", "approved", "rejected"]);
const AVATAR_BACKGROUND_VALUES = new Set(TALENT_AVATAR_BACKGROUND_IDS);

async function supabaseFromCookies() {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        get: (name) => jar.get(name)?.value,
        set() {},
        remove() {},
      },
    }
  );
}

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function cleanNullableText(value) {
  const cleaned = cleanText(value);
  return cleaned || null;
}

function toAchievements(value) {
  const lines = String(value || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.length ? lines : null;
}

function normaliseExperience(experience, index) {
  const roleTitle = cleanText(experience?.roleTitle);
  const company = cleanNullableText(experience?.company);
  const description = cleanNullableText(experience?.description);
  const location = cleanNullableText(experience?.location);
  const startDate = cleanNullableText(experience?.startDate);
  const isCurrent = Boolean(experience?.isCurrent);
  const endDate = isCurrent ? null : cleanNullableText(experience?.endDate);
  const achievements = toAchievements(experience?.achievementsText);
  const position = Number.isFinite(Number(experience?.position)) ? Number(experience.position) : index;

  const hasContent = Boolean(
    roleTitle || company || description || location || startDate || endDate || achievements?.length
  );

  if (!hasContent) return null;
  if (!roleTitle) return { error: "Each saved experience needs a role title." };

  return {
    role_title: roleTitle,
    company,
    description,
    location,
    start_date: startDate,
    end_date: endDate,
    is_current: isCurrent,
    achievements,
    position,
  };
}

async function isApplicationAdmin(sb, user) {
  const [{ data: adminRow }, email] = await Promise.all([
    sb.from("app_admins").select("user_id").eq("user_id", user.id).maybeSingle(),
    Promise.resolve(user.email?.toLowerCase() || ""),
  ]);
  const adminEmails = (process.env.NEXT_PUBLIC_ADMIN_EMAILS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  return Boolean(adminRow) || Boolean(email && adminEmails.includes(email));
}

async function getProfileAccess(req, payload = {}) {
  const sb = await supabaseFromCookies();
  const {
    data: { user },
  } = await sb.auth.getUser();

  if (!user) return { error: NextResponse.json({ error: "Not authenticated" }, { status: 401 }) };

  const searchParams = new URL(req.url).searchParams;
  const isAdmin = await isApplicationAdmin(sb, user);
  let workerId = searchParams.get("workerId") || payload.workerId || user.id;

  // The public directory only knows a profile's public ID. Admins resolve it to the worker here;
  // the admin policy lets them read other people's talent_hub_profiles rows.
  const publicId = searchParams.get("publicId");
  if (publicId) {
    if (!isAdmin) return { error: NextResponse.json({ error: "Not authorized" }, { status: 403 }) };
    const { data: target } = await sb.from("talent_hub_profiles").select("worker_id").eq("public_id", publicId).maybeSingle();
    if (!target) return { error: NextResponse.json({ error: "Profile not found" }, { status: 404 }) };
    workerId = target.worker_id;
  }
  const canManage = workerId === user.id || isAdmin;
  if (!canManage) return { error: NextResponse.json({ error: "Not authorized" }, { status: 403 }) };

  return { sb, workerId, isOwnProfile: workerId === user.id, isAdmin };
}

function toClientExperience(experience) {
  return {
    id: experience.id,
    roleTitle: experience.role_title || "",
    company: experience.company || "",
    description: experience.description || "",
    location: experience.location || "",
    startDate: experience.start_date || "",
    endDate: experience.end_date || "",
    isCurrent: Boolean(experience.is_current),
    achievementsText: Array.isArray(experience.achievements)
      ? experience.achievements.join("\n")
      : typeof experience.achievements === "string"
        ? experience.achievements
        : "",
    position: experience.position ?? 0,
  };
}

export async function GET(req) {
  const access = await getProfileAccess(req);
  if (access.error) return access.error;

  const [profileResult, availabilityResult, servicesResult, experiencesResult] = await Promise.all([
    access.sb.from("talent_hub_profiles").select("worker_id, public_id, talent_alias, headline, bio, location, visibility, status, opportunity_status, avatar_background, working_rights_slug, is_test_profile").eq("worker_id", access.workerId).maybeSingle(),
    access.sb.from("worker_availability").select("available_now, available_from").eq("worker_id", access.workerId).maybeSingle(),
    access.sb.from("worker_service_interests").select("service_id").eq("worker_id", access.workerId),
    access.sb.from("worker_experiences").select("id, role_title, company, description, location, start_date, end_date, is_current, achievements, position").eq("worker_id", access.workerId).order("position", { ascending: true }),
  ]);
  const failedResult = [
    ["profile", profileResult],
    ["availability", availabilityResult],
    ["service interests", servicesResult],
    ["experiences", experiencesResult],
  ].find(([, result]) => result.error);
  if (failedResult) {
    const [resource, result] = failedResult;
    return NextResponse.json({ error: `Unable to load ${resource}: ${result.error.message}` }, { status: 400 });
  }

  const profile = profileResult.data || {};
  const aliasParts = getTalentAliasParts(profile.talent_alias);
  return NextResponse.json({
    profile: {
      id: access.workerId,
      publicId: profile.public_id || null,
      talentAlias: profile.talent_alias || "",
      aliasDescriptor: aliasParts?.descriptor || "",
      aliasAnimal: aliasParts?.animal || "",
      headline: profile.headline || "",
      bio: profile.bio || "",
      location: profile.location || "",
      visibility: profile.visibility || "public",
      status: profile.status || "draft",
      opportunityStatus: profile.opportunity_status || DEFAULT_TALENT_OPPORTUNITY_STATUS,
      avatarBackground: profile.avatar_background || "sage",
      workingRightsSlug: profile.working_rights_slug || "",
      isTestProfile: access.isAdmin ? Boolean(profile.is_test_profile) : false,
      availableNow: Boolean(availabilityResult.data?.available_now),
      availableFrom: availabilityResult.data?.available_from || "",
      roleCategoryIds: (servicesResult.data || []).map((row) => row.service_id).filter(Boolean),
      experiences: (experiencesResult.data || []).map(toClientExperience),
    },
  });
}

export async function PUT(req) {
  const payload = await req.json().catch(() => ({}));
  const access = await getProfileAccess(req, payload);
  if (access.error) return access.error;
  const { sb, workerId, isAdmin } = access;

  if (access.isOwnProfile) {
    const { error: ensureWorkerError } = await sb.rpc("ensure_talent_hub_worker");
    if (ensureWorkerError) {
      return NextResponse.json({ error: `Unable to prepare your Talent Hub profile: ${ensureWorkerError.message}` }, { status: 400 });
    }
  }

  const requestedAlias = cleanText(payload.talentAlias);
  let talentAlias = isTalentAlias(requestedAlias) ? requestedAlias : generateTalentAlias();
  let aliasParts = getTalentAliasParts(talentAlias);
  const headline = cleanText(payload.headline);
  const bio = cleanText(payload.bio);
  const location = cleanText(payload.location);
  const visibility = cleanText(payload.visibility) || "public";
  const opportunityStatus = cleanText(payload.opportunityStatus) || DEFAULT_TALENT_OPPORTUNITY_STATUS;
  const avatarBackground = cleanText(payload.avatarBackground) || "sage";
  const workingRightsSlug = cleanNullableText(payload.workingRightsSlug);
  const availableNow = Boolean(payload.availableNow);
  const availableFrom = availableNow ? null : cleanNullableText(payload.availableFrom);
  const roleCategoryIds = Array.from(new Set(Array.isArray(payload.roleCategoryIds) ? payload.roleCategoryIds.filter(Boolean) : []));
  const rawExperiences = Array.isArray(payload.experiences) ? payload.experiences : [];

  if (!VISIBILITY_VALUES.has(visibility)) {
    return NextResponse.json({ error: "Invalid visibility." }, { status: 400 });
  }

  const status = "approved";

  if (!TALENT_OPPORTUNITY_STATUS_VALUES.has(opportunityStatus)) {
    return NextResponse.json({ error: "Invalid opportunity status." }, { status: 400 });
  }

  if (!AVATAR_BACKGROUND_VALUES.has(avatarBackground)) {
    return NextResponse.json({ error: "Invalid avatar background." }, { status: 400 });
  }

  const experiences = [];
  for (let index = 0; index < rawExperiences.length; index += 1) {
    const normalized = normaliseExperience(rawExperiences[index], index);
    if (!normalized) continue;
    if (normalized.error) {
      return NextResponse.json({ error: normalized.error }, { status: 400 });
    }
    experiences.push(normalized);
  }

  const talentProfileRow = {
    worker_id: workerId,
    headline: headline || null,
    bio: bio || null,
    location: location || null,
    visibility,
    status,
    opportunity_status: opportunityStatus,
    avatar_background: avatarBackground,
    working_rights_slug: workingRightsSlug,
    updated_at: new Date().toISOString(),
  };

  if (isAdmin) {
    talentProfileRow.is_test_profile = Boolean(payload.isTestProfile);
  }

  let talentProfileError = null;
  let publicId = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data: savedProfile, error } = await sb
      .from("talent_hub_profiles")
      .upsert({ ...talentProfileRow, talent_alias: talentAlias }, { onConflict: "worker_id" })
      .select("public_id")
      .maybeSingle();
    talentProfileError = error;
    publicId = savedProfile?.public_id || null;
    if (!talentProfileError || talentProfileError.code !== "23505") break;

    talentAlias = generateTalentAlias([talentAlias]);
    aliasParts = getTalentAliasParts(talentAlias);
  }
  if (talentProfileError) {
    const error = talentProfileError.code === "23505"
      ? "That Talent Alias was just claimed. Regenerate one and save again."
      : talentProfileError.message;
    return NextResponse.json({ error }, { status: 400 });
  }

  const { error: availabilityError } = await sb.from("worker_availability").upsert({
    worker_id: workerId,
    available_now: availableNow,
    available_from: availableFrom,
    updated_at: new Date().toISOString(),
  }, { onConflict: "worker_id" });

  if (availabilityError) {
    return NextResponse.json({ error: availabilityError.message }, { status: 400 });
  }

  const { error: deleteServicesError } = await sb
    .from("worker_service_interests")
    .delete()
    .eq("worker_id", workerId);
  if (deleteServicesError) {
    return NextResponse.json({ error: deleteServicesError.message }, { status: 400 });
  }

  if (roleCategoryIds.length) {
    const { error: insertServicesError } = await sb.from("worker_service_interests").insert(
      roleCategoryIds.map((serviceId) => ({
        worker_id: workerId,
        service_id: serviceId,
      }))
    );

    if (insertServicesError) {
      return NextResponse.json({ error: insertServicesError.message }, { status: 400 });
    }
  }

  const { error: deleteExperiencesError } = await sb.from("worker_experiences").delete().eq("worker_id", workerId);
  if (deleteExperiencesError) {
    return NextResponse.json({ error: deleteExperiencesError.message }, { status: 400 });
  }

  let savedExperiences = [];
  if (experiences.length) {
    const { data, error: insertExperiencesError } = await sb
      .from("worker_experiences")
      .insert(experiences.map((experience) => ({ ...experience, worker_id: workerId })))
      .select("id, role_title, company, description, location, start_date, end_date, is_current, achievements, position")
      .order("position", { ascending: true });

    if (insertExperiencesError) {
      return NextResponse.json({ error: insertExperiencesError.message }, { status: 400 });
    }

    savedExperiences = (data || []).map((experience) => ({
      id: experience.id,
      roleTitle: experience.role_title || "",
      company: experience.company || "",
      description: experience.description || "",
      location: experience.location || "",
      startDate: experience.start_date || "",
      endDate: experience.end_date || "",
      isCurrent: Boolean(experience.is_current),
      achievementsText: Array.isArray(experience.achievements)
        ? experience.achievements.join("\n")
        : typeof experience.achievements === "string"
          ? experience.achievements
          : "",
      position: experience.position ?? 0,
    }));
  }

  return NextResponse.json({
    ok: true,
    profile: {
      id: workerId,
      publicId,
      talentAlias,
      aliasDescriptor: aliasParts.descriptor,
      aliasAnimal: aliasParts.animal,
      headline: talentProfileRow.headline || "",
      bio: talentProfileRow.bio || "",
      location: talentProfileRow.location || "",
      visibility: talentProfileRow.visibility,
      status: talentProfileRow.status,
      opportunityStatus: talentProfileRow.opportunity_status,
      avatarBackground: talentProfileRow.avatar_background,
      workingRightsSlug: talentProfileRow.working_rights_slug || "",
      isTestProfile: isAdmin ? Boolean(talentProfileRow.is_test_profile) : false,
      availableNow,
      availableFrom: availableFrom || "",
      roleCategoryIds,
      experiences: savedExperiences,
    },
  });
}

export async function DELETE() {
  const sb = await supabaseFromCookies();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { data: resumes, error: resumesError } = await sb
    .from("talent_resume_files")
    .select("id, object_path")
    .eq("candidate_worker_id", user.id);
  if (resumesError) return NextResponse.json({ error: resumesError.message }, { status: 400 });

  const objectPaths = (resumes || []).map((resume) => resume.object_path).filter(Boolean);
  if (objectPaths.length) {
    const { error: storageError } = await sb.storage.from("talent-resumes").remove(objectPaths);
    if (storageError) return NextResponse.json({ error: `Unable to remove private resume files: ${storageError.message}` }, { status: 400 });
  }

  const deletionSteps = [
    ["resume records", sb.from("talent_resume_files").delete().eq("candidate_worker_id", user.id)],
    ["experience", sb.from("worker_experiences").delete().eq("worker_id", user.id)],
    ["specialisations", sb.from("worker_service_interests").delete().eq("worker_id", user.id)],
    ["availability", sb.from("worker_availability").delete().eq("worker_id", user.id)],
    ["Talent Hub profile", sb.from("talent_hub_profiles").delete().eq("worker_id", user.id)],
  ];

  for (const [resource, operation] of deletionSteps) {
    const { error } = await operation;
    if (error) return NextResponse.json({ error: `Unable to remove ${resource}: ${error.message}` }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}