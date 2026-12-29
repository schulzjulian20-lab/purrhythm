"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { medicalOf, SOURCES, sourceNumber, type SourceId } from "@/lib/content";
import { phaseGuides, searchQa, sourcesOf, type GuidePhase, type Line, type QaItem } from "@/lib/cycle-knowledge";
import { DotsCat, type CatPhase } from "./cat";
import { Icon, type IconName } from "./icons";
import { reveal, revealAboveKeyboard } from "./reveal";
import { useSheetChrome, useSheetDrag } from "./sheet-drag";
import { useI18n } from "@/lib/i18n/react";
import { useApp } from "@/lib/store";
import { isOn } from "@/lib/view-prefs";

const PHASES: { id: GuidePhase; color: string; cat: CatPhase }[] = [
  { id: "menstruation", color: "var(--per)", cat: 1 },
  { id: "follicular", color: "var(--accent)", cat: 2 },
  { id: "ovulation", color: "var(--fert)", cat: 3 },
  { id: "luteal", color: "#b08be8", cat: 4 },
  { id: "pms", color: "#d98bb8", cat: 4 },
];

type Cat = "alle" | QaItem["category"];
const CATS: readonly Cat[] = ["alle", "beschwerden", "zyklus", "ausfluss", "aerztin"];

/** Wissens- & Q&A-Sheet: aktuelle Phase zuerst, alle 5 Phasen wählbar, darunter durchsuchbares Q&A. */
export function KnowledgeSheet({
  open,
  current,
  onClose,
  onOpenReport,
}: {
  open: boolean;
  /** Phase von heute; null, wenn sie sich nicht sagen lässt. */
  current: GuidePhase | null;
  onClose: () => void;
  onOpenReport: () => void;
}) {
  const { lang, t } = useI18n();
  const { viewPrefs } = useApp();
  const o = t.knowledge;
  const medical = medicalOf(lang);
  const [phase, setPhase] = useState<GuidePhase>(current ?? "menstruation");
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<Cat>("alle");
  const [openQa, setOpenQa] = useState<string | null>(null);
  const [prevOpen, setPrevOpen] = useState(open);
  const sheetRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setPhase(current ?? "menstruation");
      setOpenQa(null);
    }
  }

  useEffect(() => {
    if (open) bodyRef.current?.scrollTo({ top: 0 });
  }, [open]);

  useSheetChrome(open, onClose, titleRef, ".know");
  useSheetDrag({ open, onClose, sheetRef, scrimRef, bodyRef });

  const results = useMemo(() => searchQa(query, lang).filter((q) => cat === "alle" || q.category === cat), [query, cat, lang]);
  const guide = phaseGuides(lang)[phase];
  const pIdx = PHASES.findIndex((p) => p.id === phase);
  const pColor = PHASES[pIdx]?.color ?? "var(--accent)";

  return (
    <>
      <div ref={scrimRef} className={`scrim${open ? " on" : ""}`} onClick={onClose} aria-hidden="true" />
      <div
        ref={sheetRef}
        className={`sheet know${open ? " on" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="kn-title"
        inert={!open}
      >
        <div className="sh-top" data-sheet-handle>
          <div className="grab" aria-hidden="true" />
          <div className="sh-h">
            <div>
              <p>{o.eyebrow}</p>
              <h2 id="kn-title" ref={titleRef} tabIndex={-1} style={{ outline: "none" }}>
                {o.title}
              </h2>
            </div>
            <button type="button" className="xbtn" onClick={onClose} aria-label={t.common.close}>
              <span>
                <Icon name="x" />
              </span>
            </button>
          </div>
        </div>

        <div className="sh-b kn-b" ref={bodyRef}>
          <div className="kn-tabs" role="tablist" aria-label={o.phaseTabs} style={{ "--i": pIdx, "--pc": pColor } as CSSProperties}>
            <span className="kn-ind" aria-hidden="true" />
            {PHASES.map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={p.id === phase}
                className={p.id === current ? "now" : undefined}
                onClick={() => setPhase(p.id)}
              >
                {o.short[p.id]}
                {p.id === current && (
                  <>
                    <i aria-hidden="true" />
                    <span className="sr-only">{o.nowSr}</span>
                  </>
                )}
              </button>
            ))}
          </div>

          <article className="kn-phase" key={phase} role="tabpanel" aria-label={guide.title} style={{ "--pc": pColor } as CSSProperties}>
            {isOn(viewPrefs, "showCat") && <DotsCat phase={PHASES[pIdx].cat} />}
            <div className="kn-ph-h">
              {phase === current && <span className="kn-now">{o.nowForYou}</span>}
              <h3>{guide.title}</h3>
              <p className="kn-days">
                <Lines lines={guide.daysHint} />
              </p>
            </div>
            <KnBlock icon="sparkle" title={o.hormones} lines={guide.hormones} i={0} />
            <KnBlock icon="heart" title={o.body} lines={guide.body} i={1} />
            <div className="kn-blk kn-care" style={{ "--k": 2 } as CSSProperties}>
              <p className="kn-blk-h">
                <Icon name="check" /> {o.care}
              </p>
              <ul>
                {guide.selfCare.map((l) => (
                  <li key={l.text}>
                    <Lines lines={[l]} />
                  </li>
                ))}
              </ul>
            </div>
            <KnBlock icon="drop" title={o.nutrition} lines={guide.nutritionAndMove} i={3} />
          </article>

          <section className="kn-qa" aria-labelledby="kn-qa-h">
            <h3 id="kn-qa-h" className="kn-sec">{o.qa}</h3>
            <div className="kn-search" ref={searchRef}>
              <Icon name="search" />
              <input
                type="search"
                inputMode="search"
                enterKeyHint="search"
                placeholder={o.searchPlaceholder}
                aria-label={o.searchLabel}
                value={query}
                onFocus={() => revealAboveKeyboard(searchRef.current, { container: bodyRef.current, bottom: 220, top: 8 })}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOpenQa(null);
                }}
              />
              {query && (
                <button type="button" className="kn-clear" aria-label={o.clear} onClick={() => setQuery("")}>
                  <Icon name="x" />
                </button>
              )}
            </div>
            <div className="kn-cats" role="group" aria-label={o.category}>
              {CATS.map((id) => (
                <button key={id} type="button" aria-pressed={cat === id} onClick={() => setCat(id)}>
                  {id === "alle" ? o.all : o.categories[id]}
                </button>
              ))}
            </div>

            <div className="kn-list" aria-live="polite">
              {results.length === 0 ? (
                <p className="kn-empty">{o.empty}</p>
              ) : (
                results.map((q, i) => (
                  <QaCard
                    key={q.id}
                    item={q}
                    i={i}
                    open={openQa === q.id}
                    onToggle={(el) => {
                      const next = openQa === q.id ? null : q.id;
                      setOpenQa(next);
                      if (next) reveal(el, { container: bodyRef.current, bottom: 14, top: 10 });
                    }}
                    onOpenReport={onOpenReport}
                  />
                ))
              )}
            </div>
          </section>

          <button type="button" className="card doc-link kn-doc" onClick={onOpenReport}>
            <span className="doc-link-ic" aria-hidden="true">
              <Icon name="doc" />
            </span>
            <span className="doc-link-t">
              <b>{o.openReport}</b>
              <small>{o.openReportSub}</small>
            </span>
            <Icon name="r" className="doc-link-go" />
          </button>

          <section className="kn-src" aria-labelledby="kn-src-h">
            <h3 id="kn-src-h" className="kn-sec">{o.sources}</h3>
            <p>{medical.knowledgeIntro.text}</p>
            <ol>
              {(Object.keys(SOURCES) as SourceId[]).map((id) => (
                <li key={id}>
                  <a href={SOURCES[id].url} target="_blank" rel="noreferrer">
                    {SOURCES[id].publisher}: {SOURCES[id].title}
                    {SOURCES[id].url.includes(".de/") && o.germanSource}
                  </a>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}

/** Aussagen hintereinander, jede mit den Nummern ihrer Quellen. */
function Lines({ lines }: { lines: readonly Line[] }) {
  const { t } = useI18n();
  return (
    <>
      {lines.map((l) => (
        <span key={l.text}>
          {l.text}
          {sourcesOf(l).length > 0 && (
            <sup className="src" aria-label={t.knowledge.sourceRefs(sourcesOf(l).map(sourceNumber).join(", "))}>
              {sourcesOf(l).map(sourceNumber).join(",")}
            </sup>
          )}{" "}
        </span>
      ))}
    </>
  );
}

function KnBlock({ icon, title, lines, i }: { icon: IconName; title: string; lines: readonly Line[]; i: number }) {
  if (lines.length === 0) return null;
  return (
    <div className="kn-blk" style={{ "--k": i } as CSSProperties}>
      <p className="kn-blk-h">
        <Icon name={icon} /> {title}
      </p>
      <p className="kn-blk-t">
        <Lines lines={lines} />
      </p>
    </div>
  );
}

function QaCard({
  item,
  i,
  open,
  onToggle,
  onOpenReport,
}: {
  item: QaItem;
  i: number;
  open: boolean;
  onToggle: (el: HTMLElement | null) => void;
  onOpenReport: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { t } = useI18n();
  const id = `qa-${item.id}`;
  return (
    <div ref={ref} className={`qa${open ? " open" : ""}${item.category === "aerztin" ? " doc" : ""}`} style={{ "--k": Math.min(i, 6) } as CSSProperties}>
      <button type="button" className="qa-q" aria-expanded={open} aria-controls={id} onClick={() => onToggle(ref.current)}>
        <span className="qa-cat">{item.categoryLabel}</span>
        <span className="qa-t">{item.question}</span>
        <Icon name="r" className="qa-chev" />
      </button>
      <div className="qa-wrap" id={id} inert={!open}>
        <div className="qa-in">
          <p className="qa-short">
            <Lines lines={[item.shortAnswer]} />
          </p>
          <ul>
            {item.details.map((d) => (
              <li key={d.text}>
                <Lines lines={[d]} />
              </li>
            ))}
          </ul>
          {item.category === "aerztin" && (
            <button type="button" className="btn btn-s qa-doc" onClick={onOpenReport}>
              <Icon name="doc" /> {t.knowledge.showReport}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
