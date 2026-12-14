export function setupPagination(root: HTMLElement, getItems: () => HTMLElement[], parameter = 'page', pageSize = 6) {
  const nav = root.querySelector<HTMLElement>(':scope > .pagination')!;
  const view = root.ownerDocument.defaultView!;
  const document = root.ownerDocument;
  const render = () => {
    const items = getItems();
    const url = new URL(view.location.href);
    const total = Math.max(1, Math.ceil(items.length / pageSize));
    const requested = Number(url.searchParams.get(parameter) || 1);
    const page = Number.isSafeInteger(requested) ? Math.min(total, Math.max(1, requested)) : 1;
    if (url.searchParams.has(parameter) && url.searchParams.get(parameter) !== (page === 1 ? null : String(page))) {
      if (page === 1) url.searchParams.delete(parameter);
      else url.searchParams.set(parameter, String(page));
      view.history.replaceState(null, '', url);
    }
    items.forEach((item, index) => { item.hidden = index < (page - 1) * pageSize || index >= page * pageSize; });
    nav.replaceChildren();
    nav.hidden = total <= 1;
    const add = (label: string, target: number, current = false) => {
      const valid = target >= 1 && target <= total;
      const node = document.createElement(valid ? 'a' : 'span');
      node.textContent = label;
      if (valid) {
        const destination = new URL(url);
        if (target === 1) destination.searchParams.delete(parameter);
        else destination.searchParams.set(parameter, String(target));
        destination.hash = root.id;
        node.setAttribute('href', `${destination.pathname}${destination.search}${destination.hash}`);
        if (current) node.setAttribute('aria-current', 'page');
      } else node.setAttribute('aria-disabled', 'true');
      nav.append(node);
    };
    add('← 上一页', page - 1);
    const pages = [...new Set([1, page - 1, page, page + 1, total])].filter(value => value >= 1 && value <= total).sort((a, b) => a - b);
    let previous = 0;
    for (const number of pages) {
      if (number - previous > 1) { const gap = document.createElement('span'); gap.textContent = '…'; nav.append(gap); }
      add(String(number), number, number === page);
      previous = number;
    }
    add('下一页 →', page + 1);
    root.querySelector<HTMLElement>(':scope > .pagination-status')!.textContent = items.length ? `共 ${items.length} 篇，第 ${page} / ${total} 页` : '';
  };
  nav.addEventListener('click', event => {
    if (!(event instanceof view.MouseEvent) || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest('a');
    if (!link) return;
    event.preventDefault();
    view.history.pushState(null, '', link.href);
    render();
    root.scrollIntoView({ block: 'start' });
    root.focus({ preventScroll: true });
  });
  return { render };
}
