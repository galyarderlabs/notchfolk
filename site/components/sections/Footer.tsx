import {asset} from '@/lib/asset';
import {RELEASE, REPO} from '@/lib/site';

const COLUMNS: {title: string; links: {label: string; href: string}[]}[] = [
  {title: 'Product', links: [
    {label: 'Live demo', href: asset('/#demo')},
    {label: 'Look', href: asset('/#new')},
    {label: 'Features', href: asset('/#features')},
    {label: 'Assistant', href: asset('/#assistant')},
    {label: 'Pages', href: asset('/#pages')},
    {label: 'Install', href: asset('/#install')},
  ]},
  {title: 'Resources', links: [
    {label: 'Installation guide', href: `${REPO}/blob/main/docs/install.md`},
    {label: 'Releases', href: `${REPO}/releases`},
    {label: 'Changelog', href: RELEASE.changelog},
    {label: 'Privacy', href: `${REPO}/blob/main/SECURITY.md#what-leaves-your-computer`},
    {label: 'D-Bus API', href: `${REPO}/blob/main/docs/dbus-api.md`},
  ]},
  {title: 'Project', links: [
    {label: 'Source code', href: REPO},
    {label: 'Report an issue', href: `${REPO}/issues`},
    {label: 'Contributing', href: `${REPO}/blob/main/CONTRIBUTING.md`},
    {label: 'Security', href: `${REPO}/blob/main/SECURITY.md`},
  ]},
];

/** The page's end, on the morning's water under the isle: nothing of its own behind it. */
export function Footer() {
  return (
    <footer data-sea="foot" className="wrap pb-8 pt-10">
      <nav data-quiet aria-label="More about Notchfolk" className="mx-auto grid max-w-[760px] grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3">
        {COLUMNS.map(col => (
          <div key={col.title}>
            <h3 className="font-mono text-[14px] font-semibold text-foam">{col.title}</h3>
            <ul className="mt-3 flex flex-col">
              {col.links.map(l => (
                <li key={l.label}><a href={l.href} className="link inline-block py-1.5 text-[15px] !text-[#eadadd] !decoration-transparent hover:!text-white hover:!decoration-current">{l.label}</a></li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <p data-quiet className="mt-12 flex flex-wrap justify-center gap-x-6 gap-y-2 text-center font-mono text-[13px] text-[#d9c8d0]">
        <span>© 2026 galyarderlabs · GPL-3.0-or-later · Forked from <a className="link" href="https://github.com/zickrian/isle">Isle</a> by zickrian</span>
        <a href={RELEASE.href} className="transition-colors hover:text-white">v{RELEASE.version}, {RELEASE.date}</a>
        {/* Who made the typeface, the logos and the bot. */}
        <a href="https://github.com/galyarderlabs/notchfolk-site/blob/main/CREDITS.md" className="transition-colors hover:text-white">Credits</a>
      </p>
    </footer>
  );
}
