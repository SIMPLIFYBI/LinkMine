// Import individual SVGs to keep the full Fluent icon collection out of the Vault bundles.
import { Apps24Regular } from "@fluentui/react-icons/svg/apps";
import { BranchFork24Regular } from "@fluentui/react-icons/svg/branch-fork";
import { Code24Regular } from "@fluentui/react-icons/svg/code";
import { Document24Regular } from "@fluentui/react-icons/svg/document";
import { DocumentPdf24Regular } from "@fluentui/react-icons/svg/document-pdf";
import { DocumentText24Regular } from "@fluentui/react-icons/svg/document-text";
import { Globe24Regular } from "@fluentui/react-icons/svg/globe";
import { SlideText24Regular } from "@fluentui/react-icons/svg/slide-text";
import { TableSimple24Regular } from "@fluentui/react-icons/svg/table-simple";

export const RESOURCE_FORMAT_LABELS = {
  website: "Website",
  repository: "Repository",
  excel: "Excel",
  word: "Word",
  powerpoint: "PowerPoint",
  script: "Script",
  app: "App",
  pdf: "PDF",
  generic: "Resource",
};

const RESOURCE_FORMAT_ICONS = {
  website: Globe24Regular,
  repository: BranchFork24Regular,
  excel: TableSimple24Regular,
  word: DocumentText24Regular,
  powerpoint: SlideText24Regular,
  script: Code24Regular,
  app: Apps24Regular,
  pdf: DocumentPdf24Regular,
  generic: Document24Regular,
};

export function ResourceFormatGlyph({ format, className = "h-3.5 w-3.5" }) {
  const Icon = RESOURCE_FORMAT_ICONS[format] || RESOURCE_FORMAT_ICONS.generic;
  return <Icon aria-hidden="true" className={className} />;
}
