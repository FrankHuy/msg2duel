import {createRoot} from "react-dom/client";
import Lobby from "./lobby";
import {remote} from "../lib/transport";
import "./base.css";
import "./panels.css";
import "./responsive.css";
import "./modes.css";

createRoot(document.getElementById("root")!).render(<Lobby connection={remote}/>);
