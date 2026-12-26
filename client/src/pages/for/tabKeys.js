// Keyboard behaviour for a role="tablist": only the selected tab is a Tab stop, and the
// arrow keys, Home and End move between tabs. Spread on each role="tab" button.
export const tabKeys = (index, active, count, select) => ({
  tabIndex: index === active ? 0 : -1,
  onKeyDown: (e) => {
    const next = {
      ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: count - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const to = (next + count) % count;
    select(to);
    e.currentTarget.parentElement.children[to]?.focus();
  },
});
