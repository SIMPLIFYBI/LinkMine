import TalentHubDeck from "./TalentHubDeck.client";
import { supabaseServerClient } from "@/lib/supabaseServerClient";
import { supabasePublicServer } from "@/lib/supabasePublicServer";
import { getExampleIds } from "@/lib/talentExamplesServer";
import { isOriginalExample } from "@/lib/talentSamples.mjs";
import { formatAvailability, formatExperienceWindow, orderTalent } from "@/lib/talentDirectory.mjs";
import Link from "next/link";
import styles from "./talent.module.css";
import { getResolvedSiteMarket } from "@/lib/siteMarketServer";
import { getTalentAliasParts } from "@/lib/talentAliases";
import { DEFAULT_TALENT_OPPORTUNITY_STATUS, getTalentOpportunityStatus } from "@/lib/talentOpportunityStatuses";
import { socialOpenGraph } from "@/lib/socialMetadata";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const title = "Talent Hub for Mining and Oil & Gas Careers";
const description = "Explore mining and oil & gas talent by role and location. Create a YouMine profile under an alias and choose which employers to connect with.";
const url = "https://youmine.io/talenthub";
const image = { url: url + "/share", width: 1200, height: 630, alt: "YouMine Talent Hub for mining and oil & gas" };

export const metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: socialOpenGraph({ title: title + " · YouMine", description, url, image, locale: "en_AU" }),
  twitter: { card: "summary_large_image", title, description, images: [image] },
};

const schema = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  "@id": url + "#webpage",
  url,
  name: title,
  description,
  inLanguage: "en-AU",
  isPartOf: { "@type": "WebSite", name: "YouMine", url: "https://youmine.io/" },
  about: ["Mining careers", "Oil and gas careers", "Recruitment"],
  primaryImageOfPage: { "@type": "ImageObject", url: image.url, width: image.width, height: image.height, caption: image.alt },
};

function normaliseAchievements(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || "").trim()).filter(Boolean).join("\n");
  }
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    return Object.values(value).map((item) => String(item || "").trim()).filter(Boolean).join("\n");
  }
  return "";
}

async function getEditorData(user, sb) {
  if (!user) return {};
  const authClient = await supabaseServerClient();
  const options = [
    sb
      .from("service_categories")
      .select("id, name, market")
      .in("market", ["mining", "oil_gas"])
      .order("position", { ascending: true })
      .order("name", { ascending: true }),
    sb
      .from("services")
      .select("id, name, slug, description, category_id")
      .in("market", ["mining", "oil_gas"])
      .order("position", { ascending: true })
      .order("name", { ascending: true }),
    sb
      .from("working_rights_categories")
      .select("slug, name")
      .order("position", { ascending: true })
      .order("name", { ascending: true }),
  ];

  const [serviceCategoriesResult, servicesResult, workingRightsOptionsResult, profile, availability,
    services, experiences, favourites] = await Promise.all([
    ...options,
    authClient
      .from("talent_hub_profiles")
      .select("worker_id, talent_alias, headline, bio, location, visibility, status, opportunity_status, avatar_background, working_rights_slug")
      .eq("worker_id", user.id)
      .maybeSingle(),
    authClient
      .from("worker_availability")
      .select("worker_id, available_now, available_from")
      .eq("worker_id", user.id)
      .maybeSingle(),
    authClient
      .from("worker_service_interests")
      .select("service_id")
      .eq("worker_id", user.id),
    authClient
      .from("worker_experiences")
      .select("id, role_title, company, description, location, start_date, end_date, is_current, achievements, position")
      .eq("worker_id", user.id)
      .order("position", { ascending: true })
      .order("start_date", { ascending: false }),
    authClient.from("worker_favourites").select("worker_id").eq("user_id", user.id),
  ]);

  const editorError = [serviceCategoriesResult, servicesResult, workingRightsOptionsResult,
    profile, availability, services, experiences].some((result) => result.error);
  const currentTalentProfile = profile.data;
  const currentWorkerAvailability = availability.data;
  const currentWorkerServices = services.data || [];
  const currentWorkerExperiences = experiences.data || [];

  const currentAliasParts = getTalentAliasParts(currentTalentProfile?.talent_alias);
  const currentProfile = {
    id: currentTalentProfile?.worker_id || null,
    originalExample: isOriginalExample(user.id),
    talentAlias: currentTalentProfile?.talent_alias || "",
    aliasDescriptor: currentTalentProfile?.alias_descriptor || currentAliasParts?.descriptor || "",
    aliasAnimal: currentTalentProfile?.alias_animal || currentAliasParts?.animal || "",
    headline: currentTalentProfile?.headline || "",
    bio: currentTalentProfile?.bio || "",
    location: currentTalentProfile?.location || "",
    visibility: currentTalentProfile?.visibility || "public",
    status: currentTalentProfile?.status || "draft",
    opportunityStatus: currentTalentProfile?.opportunity_status || DEFAULT_TALENT_OPPORTUNITY_STATUS,
    avatarBackground: currentTalentProfile?.avatar_background || "sage",
    workingRightsSlug: currentTalentProfile?.working_rights_slug || "",
    availableNow: Boolean(currentWorkerAvailability?.available_now),
    availableFrom: currentWorkerAvailability?.available_from || "",
    roleCategoryIds: currentWorkerServices.map((row) => row.service_id).filter(Boolean),
    experiences: currentWorkerExperiences.map((experience) => ({
      id: experience.id,
      roleTitle: experience.role_title || "",
      company: experience.company || "",
      description: experience.description || "",
      location: experience.location || "",
      startDate: experience.start_date || "",
      endDate: experience.end_date || "",
      isCurrent: Boolean(experience.is_current),
      achievementsText: normaliseAchievements(experience.achievements),
      position: experience.position ?? 0,
    })),
  };

  if (currentProfile.id && !currentProfile.experiences.length) {
    currentProfile.experiences = [
      {
        id: "new-0",
        roleTitle: "",
        company: "",
        description: "",
        location: "",
        startDate: "",
        endDate: "",
        isCurrent: false,
        achievementsText: "",
        position: 0,
      },
    ];
  }

  const serviceCategoriesById = new Map(
    (serviceCategoriesResult.data || []).map((category) => [category.id, category])
  );
  const roleOptions = (servicesResult.data || []).flatMap((service) => {
    const category = serviceCategoriesById.get(service.category_id);
    if (!category) return [];
    return [{
      id: service.id,
      name: service.name,
      slug: service.slug,
      description: service.description || "",
      groupName: category.name,
      market: category.market,
    }];
  });

  const workingRightsOptions = (workingRightsOptionsResult.data || []).map((option) => ({
    slug: option.slug,
    name: option.name,
  }));

  return {
    currentProfile, roleOptions, workingRightsOptions, editorError,
    savedIds: favourites.error ? null : (favourites.data || []).map((row) => row.worker_id),
  };
}

async function getDirectory(sb) {
  const { data: workersRaw, error } = await sb
    .from("talent_hub_public_profiles")
    .select("worker_id, talent_alias, headline, bio, location, opportunity_status, avatar_background, working_rights_slug")
    .order("created_at", { ascending: false })
    .order("worker_id")
    .limit(150);
  if (error) return { workers: [], directoryError: true };

  const workerIds = workersRaw.map((worker) => worker.worker_id).filter(Boolean);
  const workingRightsSlugs = Array.from(
    new Set(workersRaw.map((worker) => worker.working_rights_slug).filter(Boolean))
  );

  const [rolesResult, availabilityResult, experiencesResult, workingRightsResult, testWorkerIds] = await Promise.all([
    workerIds.length
      ? sb
          .from("talent_hub_public_profile_services")
          .select("worker_id, service_name, service_slug")
          .in("worker_id", workerIds)
      : Promise.resolve({ data: [] }),
    workerIds.length
      ? sb
          .from("worker_availability")
          .select("worker_id, available_now, available_from")
          .in("worker_id", workerIds)
      : Promise.resolve({ data: [] }),
    workerIds.length
      ? sb
          .from("worker_experiences")
          .select("worker_id, role_title, company, description, start_date, end_date, is_current, position")
          .in("worker_id", workerIds)
          .order("is_current", { ascending: false })
          .order("position", { ascending: true })
          .order("start_date", { ascending: false })
      : Promise.resolve({ data: [] }),
    workingRightsSlugs.length
      ? sb
          .from("working_rights_categories")
          .select("slug, name")
          .in("slug", workingRightsSlugs)
      : Promise.resolve({ data: [] }),
    getExampleIds(workerIds).catch(() => null),
  ]);

  if (!testWorkerIds || [rolesResult, availabilityResult, experiencesResult, workingRightsResult].some((result) => result.error)) {
    return { workers: [], directoryError: true };
  }

  const rolesByWorker = new Map();
  for (const row of rolesResult.data || []) {
    const current = rolesByWorker.get(row.worker_id) || [];
    if (row.service_name) {
      current.push({
        name: row.service_name,
        slug: row.service_slug,
      });
    }
    rolesByWorker.set(row.worker_id, current);
  }

  const availabilityByWorker = new Map();
  for (const row of availabilityResult.data || []) {
    availabilityByWorker.set(row.worker_id, row);
  }

  const experiencesByWorker = new Map();
  for (const row of experiencesResult.data || []) {
    const current = experiencesByWorker.get(row.worker_id) || [];
    if (current.length < 3) {
      current.push({
        roleTitle: row.role_title,
        company: row.company,
        description: row.description,
        dateRange: formatExperienceWindow(row.start_date, row.end_date, row.is_current),
      });
      experiencesByWorker.set(row.worker_id, current);
    }
  }

  const workingRightsBySlug = new Map(
    (workingRightsResult.data || []).map((row) => [row.slug, row.name])
  );

  const workers = orderTalent(workersRaw.map((worker) => {
    const bio = (worker.bio || "").trim();
    const aliasParts = getTalentAliasParts(worker.talent_alias);
    const availability = availabilityByWorker.get(worker.worker_id);

    return {
      id: worker.worker_id,
      displayName: worker.talent_alias,
      aliasDescriptor: worker.alias_descriptor || aliasParts?.descriptor || "",
      aliasAnimal: worker.alias_animal || aliasParts?.animal || "",
      headline: worker.headline || "",
      bioPreview: bio.length > 240 ? bio.slice(0, 240).trimEnd() + "…" : bio,
      location: worker.location || "",
      roles: rolesByWorker.get(worker.worker_id) || [],
      opportunityStatus: getTalentOpportunityStatus(worker.opportunity_status)?.label || null,
      avatarBackground: worker.avatar_background || "sage",
      availability: formatAvailability(availability?.available_now, availability?.available_from),
      workingRights: worker.working_rights_slug
        ? workingRightsBySlug.get(worker.working_rights_slug) || null
        : null,
      experiences: experiencesByWorker.get(worker.worker_id) || [],
      isExample: testWorkerIds.has(worker.worker_id),
      originalExample: isOriginalExample(worker.worker_id),
    };
  }));

  return { workers };
}

function TalentGuide() {
  return (
    <section id="how-it-works" className={styles.guide} aria-labelledby="guide-heading">
      <div>
        <p className={styles.kicker}>A guide to Talent Hub</p>
        <h2 id="guide-heading">How it works</h2>
        <p>Looking for work? You can also <Link href="/jobs">browse mining and oil &amp; gas jobs</Link>.</p>
      </div>
      <div>
        <details open>
          <summary>What can employers see?</summary>
          <p>Your public profile shows your animal alias, location, skills, recent roles and availability.
            Leave names and contact details out of your description if you want to stay anonymous.
            Switch to private to hide your profile from the directory.</p>
        </details>
        <details>
          <summary>Who can read my CV?</summary>
          <p>Your uploaded CV stays private. After you accept a request, you can choose to share it in that conversation.</p>
        </details>
        <details>
          <summary>How do I contact a candidate?</summary>
          <p>Sign in, open a member profile and send a connection request with a short note about the role.
            If they accept, continue the conversation in Connections. Looking for specialist advice?
            {" "}<Link href="/consultants">Find a consultant</Link>.</p>
        </details>
        <details>
          <summary>What is an example profile?</summary>
          <p>Examples show how different jobs and skills look on Talent Hub. They are fictional and cannot receive requests.</p>
        </details>
      </div>
    </section>
  );
}

export default async function TalentHubPage() {
  const sb = supabasePublicServer();
  const access = getResolvedSiteMarket();
  const [{ market, isAdmin, user }, directory, editor] = await Promise.all([
    access,
    getDirectory(sb),
    access.then(({ user }) => getEditorData(user, sb)),
  ]);

  return (
    <div className={styles.page} data-market={market}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <TalentHubDeck
        key={user?.id || "guest"}
        {...directory}
        {...editor}
        market={market}
        isAdmin={Boolean(isAdmin)}
        userId={user?.id}
      >
        <TalentGuide />
      </TalentHubDeck>
    </div>
  );
}
