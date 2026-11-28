import React from "react";
import { useNavigate } from "react-router-dom";
import Home from "../customer/Home";
import RegisterModal from "../../components/Auth/RegisterModal";

function RegisterPage() {
  const navigate = useNavigate();

  return (
    <>
      <Home />
      <RegisterModal open={true} onClose={() => navigate("/")} />
    </>
  );
}

export default RegisterPage;