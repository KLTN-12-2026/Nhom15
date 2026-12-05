import { SnackbarProvider } from "notistack";

import Router from "./routes";
import CustomThemeProvider from "./theme";
import { NurseProvider } from "./auth/NurseProvider";
import { DoctorProvider } from "./auth/DoctorProvider";
import React from "react";

function App() {
  return (
    <CustomThemeProvider>
      <SnackbarProvider
        autoHideDuration={1000}
        maxSnack={3}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
      >

          <NurseProvider>
            <DoctorProvider>
              <Router />
            </DoctorProvider>
          </NurseProvider>

      </SnackbarProvider>
    </CustomThemeProvider>
  );
}

export default App;
