import { Terminal } from "lucide-react";
import AppShell from "../layout/AppShell";
import changelogData from "../data/changelog.json";

type ChangelogEntry = {
  version: string;
  date: string;
  tag: string;
  sections: { title: string; items: string[] }[];
};

const CHANGELOG: ChangelogEntry[] = changelogData;

const ChangelogPage = () => {
  return (
    <AppShell>
      <div className="max-w-3xl flex flex-col gap-6 font-mono">
        <div className="border-b-2 border-white/15 pb-4">
          <h1 className="flex items-center gap-3 text-3xl sm:text-4xl font-extrabold uppercase tracking-wider">
            <Terminal className="w-6 h-6 text-marathon-accent" />
            Changelog
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Version history and recent updates for Block Shooter.
          </p>
        </div>

        {CHANGELOG.map((entry) => (
          <section
            key={entry.version}
            className="bg-black/50 border-4 border-white/15 p-6 flex flex-col gap-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-white/10 pb-3">
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-extrabold uppercase tracking-wider text-white">
                  {entry.version}
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-widest bg-marathon-accent text-black">
                  {entry.tag}
                </span>
              </div>
              <span className="text-xs uppercase tracking-widest text-gray-400 tabular-nums">
                {entry.date}
              </span>
            </div>

            <div className="flex flex-col gap-5">
              {entry.sections.map((sec) => (
                <div key={sec.title} className="flex flex-col gap-2">
                  <h3 className="text-[11px] font-black uppercase tracking-widest text-marathon-accent">
                    {sec.title}
                  </h3>
                  <ul className="flex flex-col gap-1.5 text-xs text-gray-300 leading-relaxed">
                    {sec.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="text-marathon-accent shrink-0"
                        >
                          +
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </AppShell>
  );
};

export default ChangelogPage;
