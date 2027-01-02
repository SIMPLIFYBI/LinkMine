import { Ellipsis, X, ChevronDown } from "lucide-react";
import { mainTabs, mobileTabs, moreTabs } from "@/app/components/navTabs";
import { shortcuts, preferences } from "@/app/components/accountLinks";

// Standalone reports have no Next client runtime. Native dialogs keep the menus keyboard accessible.
function Menu({ id, title, items }) {
  return (
    <dialog id={id} aria-label={title}>
      <div>
        <strong>{title}</strong>
        <button type="button" aria-label="Close menu" data-dismiss=""><X size={20} /></button>
      </div>
      {items.map(({ href, label, longLabel, icon: Icon }) => (
        <a key={href} href={href} aria-current={href === "/intelligence" ? "location" : undefined}>
          <Icon size={19} aria-hidden="true" />{longLabel || label}
        </a>
      ))}
    </dialog>
  );
}

export default function ReportNavigation({ market, initial }) {
  return (
    <>
      <div className="ym-site ym-top" data-market={market}>
        <div className="ym-top-row">
          {/* Standalone HTML has no Next router to handle client navigation. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" aria-label="Home" className="ym-brand">YouMine.</a>
          <nav aria-label="Main navigation">
            {mainTabs.map(({ href, label }) => (
              <a key={href} href={href} aria-current={href === "/intelligence" ? "page" : undefined}>{label}</a>
            ))}
          </nav>
          {initial ? (
            <>
              <button type="button" aria-label="My account" aria-haspopup="dialog" aria-controls="ym-account">
                <span>{initial}</span><ChevronDown size={16} />
              </button>
              <Menu id="ym-account" title="My account" items={[...shortcuts, ...preferences]} />
            </>
          ) : (
            <div className="ym-guest"><a href="/login">Log in</a><a href="/signup">Join free</a></div>
          )}
        </div>
      </div>
      <div className="ym-site ym-bottom" data-market={market}>
        <nav aria-label="Mobile navigation">
          {mobileTabs.map(({ href, label, icon: Icon }) => (
            <a key={href} href={href}><Icon size={21} aria-hidden="true" />{label}</a>
          ))}
          <button type="button" aria-controls="ym-more" aria-haspopup="dialog" aria-current="true">
            <Ellipsis size={22} aria-hidden="true" />More
          </button>
        </nav>
        <Menu id="ym-more" title="Explore YouMine" items={moreTabs} />
      </div>
    </>
  );
}
