import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useUserContext } from '../Context/userContext';

const PrivateRoute = ({ children }) => {
  const { isLoggedIn } = useUserContext();
  const location = useLocation();

  if (!isLoggedIn) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
};

export default PrivateRoute;
