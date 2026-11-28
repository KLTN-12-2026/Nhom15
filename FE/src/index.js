import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import reportWebVitals from "./reportWebVitals";
import { BrowserRouter, useLocation } from "react-router-dom";
import LabApp from "./labs/LabApp";
import ClinicalApp from "./clinical/ClinicalApp";
import CareApp from "./care/CareApp";
import "./index.css";

function AppEntry() {
  const { pathname } = useLocation();
  if (pathname === '/care' || pathname.startsWith('/care/')) return <CareApp />;
  if (pathname === '/clinical' || pathname.startsWith('/clinical/')) return <ClinicalApp />;
  return pathname === '/labs' || pathname.startsWith('/labs/') ? <LabApp /> : <App />;
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <BrowserRouter>
      <AppEntry />
    </BrowserRouter>
  </React.StrictMode>
);

reportWebVitals();