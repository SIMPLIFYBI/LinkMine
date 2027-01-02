import TalentHubDeck from "./TalentHubDeck.client";
import { supabaseServerClient } from "@/lib/supabaseServerClient";
import { supabasePublicServer } from "@/lib/supabasePublicServer";
import { isOriginalExample } from "@/lib/talentSamples.mjs";
import { formatAvailability, formatExperienceLength, orderTalent } from "@/lib/talentDirectory.mjs";
import { redactContactDetails } from "@/lib/contactRedaction.mjs";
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
      .select("id, name")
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
      .select("worker_id, public_id, talent_alias, headline, bio, location, visibility, status, opportunity_status, avatar_background, working_rights_slug")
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
    // Saved profiles as public IDs, so the browser never sees worker user IDs.
    authClient.rpc("talent_hub_favourite_public_ids"),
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
    publicId: currentTalentProfile?.public_id || null,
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
    }];
  });

  const workingRightsOptions = (workingRightsOptionsResult.data || []).map((option) => ({
    slug: option.slug,
    name: option.name,
  }));

  return {
    currentProfile, roleOptions, workingRightsOptions, editorError,
    savedIds: favourites.error ? null : (favourites.data || []).map((row) => (typeof row === "string" ? row : Object.values(row || {})[0])).filter(Boolean),
  };
}

// Everything here is public. The directory views are keyed by a random public_id, show role
// titles with a rounded length (no employers or dates), availability by month, and have contact
// details hidden in headlines, bios and role descriptions. Worker user IDs never reach the browser.
async function getDirectory(sb) {
  const { data: workersRaw, error } = await sb
    .from("talent_hub_directory_profiles")
    .select("public_id, talent_alias, headline, bio_preview, location, opportunity_status, avatar_background, working_rights_slug, available_now, available_from_month, is_example, is_original_example")
    .order("directory_rank", { ascending: true })
    .limit(150);
  if (error) return { workers: [], directoryError: true };

  const publicIds = workersRaw.map((worker) => worker.public_id).filter(Boolean);
  const workingRightsSlugs = Array.from(
    new Set(workersRaw.map((worker) => worker.working_rights_slug).filter(Boolean))
  );

  const [rolesResult, experiencesResult, workingRightsResult] = await Promise.all([
    publicIds.length
      ? sb
          .from("talent_hub_directory_services")
          .select("public_id, service_name, service_slug")
          .in("public_id", publicIds)
      : Promise.resolve({ data: [] }),
    publicIds.length
      ? sb
          .from("talent_hub_directory_experiences")
          .select("public_id, role_title, description, is_current, duration_months, display_order")
          .in("public_id", publicIds)
          .order("public_id", { ascending: true })
          .order("display_order", { ascending: true })
      : Promise.resolve({ data: [] }),
    workingRightsSlugs.length
      ? sb
          .from("working_rights_categories")
          .select("slug, name")
          .in("slug", workingRightsSlugs)
      : Promise.resolve({ data: [] }),
  ]);

  if ([rolesResult, experiencesResult, workingRightsResult].some((result) => result.error)) {
    return { workers: [], directoryError: true };
  }

  const rolesByWorker = new Map();
  for (const row of rolesResult.data || []) {
    const current = rolesByWorker.get(row.public_id) || [];
    if (row.service_name) {
      current.push({
        name: row.service_name,
        slug: row.service_slug,
      });
    }
    rolesByWorker.set(row.public_id, current);
  }

  const experiencesByWorker = new Map();
  for (const row of experiencesResult.data || []) {
    const current = experiencesByWorker.get(row.public_id) || [];
    if (current.length < 3) {
      current.push({
        roleTitle: redactContactDetails(row.role_title || ""),
        description: redactContactDetails(row.description || ""),
        dateRange: formatExperienceLength(row.duration_months, row.is_current),
      });
      experiencesByWorker.set(row.public_id, current);
    }
  }

  const workingRightsBySlug = new Map(
    (workingRightsResult.data || []).map((row) => [row.slug, row.name])
  );

  const workers = orderTalent(workersRaw.map((worker) => {
    const aliasParts = getTalentAliasParts(worker.talent_alias);

    return {
      id: worker.public_id,
      displayName: worker.talent_alias,
      aliasDescriptor: aliasParts?.descriptor || "",
      aliasAnimal: aliasParts?.animal || "",
      headline: redactContactDetails(worker.headline || ""),
      bioPreview: redactContactDetails(worker.bio_preview || ""),
      location: worker.location || "",
      roles: rolesByWorker.get(worker.public_id) || [],
      opportunityStatus: getTalentOpportunityStatus(worker.opportunity_status)?.label || null,
      avatarBackground: worker.avatar_background || "sage",
      availability: formatAvailability(worker.available_now, worker.available_from_month),
      workingRights: worker.working_rights_slug
        ? workingRightsBySlug.get(worker.working_rights_slug) || null
        : null,
      experiences: experiencesByWorker.get(worker.public_id) || [],
      isExample: Boolean(worker.is_example),
      originalExample: Boolean(worker.is_original_example),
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
        isAdmin={Boolean(isAdmin)}
        userId={user?.id}
      >
        <TalentGuide />
      </TalentHubDeck>
    </div>
  );
}
