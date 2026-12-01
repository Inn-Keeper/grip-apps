import React, { type CSSProperties } from "react";
import { t } from "@grip/core/i18n";
import { brand, colors, font } from "./lib/tokens";
import { BrandMark } from "./components/BrandMark";
import { quietText } from "./components/fieldStyles";

type FooterLink = { label: string; action: () => void; href?: never } | { label: string; href: string; action?: never };

export function Footer({
  pages,
  onNavigate,
}: {
  pages: { id: string; label: string }[];
  onNavigate: ((page: string) => void) | null;
}) {
  // Signed out there is nowhere to go, so the menu is left out rather than
  // rendered as dead text. The mark, promise and byline still show.
  const productLinks: FooterLink[] = onNavigate
    ? pages.map((page) => ({ label: page.label, action: () => onNavigate(page.id) }))
    : [];

  return (
    <footer
      style={{
        borderTop: `1px solid ${colors.borderSoft}`,
        background: colors.bgDeep,
        padding: "24px 0 22px",
      }}
    >
      {/* Background runs edge to edge; content keeps the page width, aligned with the header. */}
      <div
        style={{
          maxWidth: "var(--page-max)",
          marginInline: "auto",
          padding: "0 24px",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 22,
            flexWrap: "wrap",
          }}
        >
          {/* Wraps on phones, so the promise drops under the logo instead of squeezing beside it. */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              flexWrap: "wrap",
              minWidth: 0,
              flex: "2 1 360px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 11,
                flex: "0 0 auto",
                minWidth: 112,
              }}
            >
              <BrandMark size={28} />
              <div>
                <div
                  style={{
                    fontSize: font.size.bodyLg,
                    fontWeight: 800,
                    color: colors.textBright,
                    lineHeight: 1,
                    whiteSpace: "nowrap",
                  }}
                >
                  {brand.productName}
                </div>
                <div
                  style={{
                    fontSize: font.size.label,
                    fontWeight: 700,
                    color: colors.textFaint,
                    marginTop: 3,
                    whiteSpace: "nowrap",
                  }}
                >
                  {brand.tagline}
                </div>
              </div>
            </div>
            <p
              style={{
                margin: 0,
                flex: "1 1 240px",
                color: quietText,
                fontSize: font.size.small,
                lineHeight: 1.55,
                maxWidth: 720,
              }}
            >
              {t("footer.promiseSuffix")}
            </p>
          </div>

          {productLinks.length > 0 && (
            <FooterLinkGroup
              title={t("footer.menu")}
              links={productLinks}
            />
          )}
        </div>

        <div
          style={{
            marginTop: 20,
            paddingTop: 14,
            borderTop: `1px solid ${colors.surface}`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            flexWrap: "wrap",
            color: colors.textFaint,
            fontSize: font.size.small,
            fontWeight: 600,
          }}
        >
          <span>{t("footer.builtBy", { year: new Date().getFullYear() })}</span>
          <span>{t("footer.location")}</span>
        </div>
      </div>
    </footer>
  );
}

function FooterLinkGroup({ title, links }: { title: string; links: FooterLink[] }) {
  const linkStyle: CSSProperties = {
    padding: "6px 0",
    background: "transparent",
    border: "none",
    color: colors.textDim,
    textDecoration: "none",
    fontSize: font.size.small,
    fontWeight: 800,
    cursor: "pointer",
    whiteSpace: "nowrap",
  };

  return (
    <nav
      aria-label={title}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: 14,
        flex: "0 1 auto",
        flexWrap: "wrap",
      }}
    >
      {/* A label, not a link: faint caps so it doesn't read as clickable. */}
      <h2
        style={{
          margin: 0,
          color: colors.textFaint,
          fontSize: font.size.caption,
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
        }}
      >
        {title}
      </h2>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: "4px 14px",
          flexWrap: "wrap",
        }}
      >
        {links.map((link) =>
          link.href ? (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="tap"
              style={linkStyle}
            >
              {link.label}
            </a>
          ) : (
            <button
              key={link.label}
              type="button"
              className="tap"
              onClick={link.action}
              style={linkStyle}
            >
              {link.label}
            </button>
          ),
        )}
      </div>
    </nav>
  );
}
