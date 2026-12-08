import React from "react";
import { Navigate } from "react-router-dom";

const NotebookRedirect: React.FC = () => {
  return <Navigate to="/app/notebook" replace />;
};

export default NotebookRedirect;
