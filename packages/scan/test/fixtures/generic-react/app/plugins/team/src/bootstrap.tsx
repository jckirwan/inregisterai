import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { store } from "./store";
import { App } from "./App";

const container = document.getElementById("root");
if (container === null) throw new Error("missing root");
const root = createRoot(container);
root.render(
  <StrictMode>
    <Provider store={store}>
      <App basePath={window.location.pathname} locale={navigator.language} theme={readTheme(container)} />
    </Provider>
  </StrictMode>,
);
export function readTheme(element: HTMLElement) {
  return element.dataset.theme === undefined ? defaultTheme : themes[element.dataset.theme] ?? defaultTheme;
}
