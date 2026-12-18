import { Link } from '@tanstack/react-router';
import type { LinkProps } from '@tanstack/react-router';

/** Navigation tabs: each tab is a route, so the active state comes from the URL, not component state. */
export function Tabs({ items }: { items: { label: string; to: LinkProps['to'] }[] }) {
  return (
    <nav className="flex gap-6 border-b border-line">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          activeOptions={{ exact: true }}
          className="-mb-px border-b-2 border-transparent pb-2 text-body font-medium text-muted hover:text-ink data-[status=active]:border-brand data-[status=active]:text-brand"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
