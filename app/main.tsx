import {createRoot} from "react-dom/client";
import Lobby from "./lobby";
import {remote} from "../lib/transport";
import "./base.css";
import "./panels.css";
import "./responsive.css";

createRoot(document.getElementById("root")!).render(<Lobby connection={remote}/>);
