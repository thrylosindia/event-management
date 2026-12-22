import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { installFunctionErrorMessages } from "./lib/function-errors";

installFunctionErrorMessages();

createRoot(document.getElementById("root")!).render(<App />);
