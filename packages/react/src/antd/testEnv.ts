/**
 * jsdom 环境补丁（只在交互测试里调用）。
 *
 * jsdom 没有实现 matchMedia / ResizeObserver，antd 的响应式组件（Form、Select、Tree、日期面板）
 * 会直接用到；不补会在挂载时抛错。`getComputedStyle` 在 jsdom 下很贵，这里按 class/style 缓存。
 *
 * 幂等：重复调用只会覆盖成同一份实现，jf-hetong 的 `scripts/test-setup.dom.ts` 已经补过也没关系。
 */
export function installDomShims(): void {
  if (typeof window === 'undefined') return;

  if (typeof window.matchMedia !== 'function') {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener() {},
        removeListener() {},
        addEventListener() {},
        removeEventListener() {},
        dispatchEvent: () => false,
      }),
    });
  }

  if (typeof globalThis.ResizeObserver === 'undefined') {
    class ResizeObserverStub {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    Object.defineProperty(globalThis, 'ResizeObserver', {
      configurable: true,
      writable: true,
      value: ResizeObserverStub,
    });
  }

  const nativeGetComputedStyle = window.getComputedStyle.bind(window);
  const cache = new WeakMap<Element, { key: string; style: CSSStyleDeclaration }>();
  window.getComputedStyle = ((element: Element) => {
    const key = `${element.getAttribute('class') ?? ''}|${element.getAttribute('style') ?? ''}`;
    const cached = cache.get(element);
    if (cached && cached.key === key) return cached.style;
    const style = nativeGetComputedStyle(element);
    cache.set(element, { key, style });
    return style;
  }) as typeof window.getComputedStyle;
}
