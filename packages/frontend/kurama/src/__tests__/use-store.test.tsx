// @vitest-environment jsdom
import { StrictMode, act, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore } from '../index.js';

type State = {
  mode: 'light' | 'dark';
  count: number;
  items: number[];
  toggle: () => void;
  increment: () => void;
};

const createTestStore = () =>
  createStore<State>((set) => ({
    mode: 'light',
    count: 0,
    items: [1, 2, 3],
    toggle: () =>
      set((state) => ({ mode: state.mode === 'light' ? 'dark' : 'light' })),
    increment: () => set((state) => ({ count: state.count + 1 })),
  }));

let container: HTMLElement;
let root: Root | undefined;
let consoleError: ReturnType<typeof vi.spyOn>;

const render = (node: ReactNode) =>
  act(() => {
    root ??= createRoot(container);
    root.render(node);
  });

const click = (id: string) =>
  act(() => container.querySelector<HTMLElement>(`#${id}`)!.click());

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  container = document.body.appendChild(document.createElement('div'));
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  container.remove();
  // React reports an unstable snapshot or a hydration mismatch with console.error
  const errors = consoleError.mock.calls;
  consoleError.mockRestore();
  vi.unstubAllGlobals();
  expect(errors).toEqual([]);
});

describe('a selector that returns a new object at each call', () => {
  const createToggle = () => {
    const useStore = createTestStore();

    return function Toggle() {
      const { mode, toggle } = useStore((state) => ({
        mode: state.mode,
        toggle: state.toggle,
      }));
      return (
        <button id="toggle" onClick={toggle}>
          {mode}
        </button>
      );
    };
  };

  it('renders and updates in the browser', () => {
    const Toggle = createToggle();

    render(<Toggle />);
    expect(container.textContent).toBe('light');

    click('toggle');
    expect(container.textContent).toBe('dark');

    click('toggle');
    expect(container.textContent).toBe('light');
  });

  it('renders and updates in strict mode', () => {
    const Toggle = createToggle();

    render(
      <StrictMode>
        <Toggle />
      </StrictMode>
    );
    click('toggle');
    expect(container.textContent).toBe('dark');
  });

  it('renders on the server', () => {
    const Toggle = createToggle();
    expect(renderToString(<Toggle />)).toBe(
      '<button id="toggle">light</button>'
    );
  });

  it('hydrates, then updates', () => {
    const Toggle = createToggle();
    const onRecoverableError = vi.fn();

    container.innerHTML = renderToString(<Toggle />);
    const button = container.querySelector('button');

    act(() => {
      root = hydrateRoot(container, <Toggle />, { onRecoverableError });
    });
    expect(container.querySelector('button')).toBe(button);
    expect(container.textContent).toBe('light');

    click('toggle');
    expect(container.textContent).toBe('dark');
    expect(onRecoverableError).not.toHaveBeenCalled();
  });

  it('hydrates with the initial state, then shows a state changed before hydration', () => {
    const useStore = createTestStore();
    let toggle: () => void;
    const Mode = () => {
      const selection = useStore((state) => ({
        mode: state.mode,
        toggle: state.toggle,
      }));
      toggle = selection.toggle;
      return <p>{selection.mode}</p>;
    };
    const onRecoverableError = vi.fn();

    container.innerHTML = renderToString(<Mode />);
    toggle!();

    act(() => {
      root = hydrateRoot(container, <Mode />, { onRecoverableError });
    });
    expect(container.textContent).toBe('dark');
    expect(onRecoverableError).not.toHaveBeenCalled();
  });

  it('accepts a selection whose entries are new objects too', () => {
    const useStore = createTestStore();
    const Nested = () => {
      const { view, increment } = useStore((state) => ({
        view: { count: state.count },
        increment: state.increment,
      }));
      return (
        <button id="nested" onClick={increment}>
          {view.count}
        </button>
      );
    };

    render(<Nested />);
    click('nested');
    expect(container.textContent).toBe('1');
  });
});

describe('renders', () => {
  it('does not render again when the selected values stay the same', () => {
    const useStore = createTestStore();
    const onRender = vi.fn();
    const Even = () => {
      const { items, increment } = useStore((state) => ({
        items: state.items,
        increment: state.increment,
      }));
      const odd = useStore((state) => state.items.filter((item) => item % 2));
      onRender();
      return (
        <button id="even" onClick={increment}>
          {items.length}/{odd.length}
        </button>
      );
    };

    render(<Even />);
    expect(onRender).toHaveBeenCalledTimes(1);

    click('even');
    click('even');
    expect(onRender).toHaveBeenCalledTimes(1);
  });

  it('keeps the reference of an equal selection between two renders', () => {
    const useStore = createTestStore();
    const selections = new Set<unknown>();
    const Component = (_: { version: number }) => {
      selections.add(useStore((state) => ({ mode: state.mode })));
      return null;
    };

    render(<Component version={1} />);
    render(<Component version={2} />);
    render(<Component version={3} />);
    expect(selections.size).toBe(1);
  });

  it('renders at every update when the whole state is read', () => {
    const useStore = createStore<{ list: string[]; add: () => void }>(
      (set) => ({
        list: [],
        // Changes the array in place: only the reference of the state is new
        add: () =>
          set((state) => {
            state.list.push('item');
            return { list: state.list };
          }),
      })
    );
    const List = () => {
      const { list, add } = useStore();
      return (
        <button id="add" onClick={add}>
          {list.length}
        </button>
      );
    };

    render(<List />);
    click('add');
    expect(container.textContent).toBe('1');
  });
});

describe('a selector that changes between two renders', () => {
  it('uses the values of the last render, before and after an update', () => {
    const useStore = createTestStore();
    const Item = ({ index }: { index: number }) => {
      const { item, count, increment } = useStore((state) => ({
        item: state.items[index],
        count: state.count,
        increment: state.increment,
      }));
      return (
        <button id="item" onClick={increment}>
          {item}:{count}
        </button>
      );
    };

    render(<Item index={0} />);
    expect(container.textContent).toBe('1:0');

    render(<Item index={2} />);
    expect(container.textContent).toBe('3:0');

    click('item');
    expect(container.textContent).toBe('3:1');
  });

  it('works with a selector that returns a primitive value', () => {
    const useStore = createTestStore();
    const Item = ({ index }: { index: number }) => (
      <>{useStore((state) => state.items[index])}</>
    );

    render(<Item index={0} />);
    render(<Item index={1} />);
    expect(container.textContent).toBe('2');
  });
});
