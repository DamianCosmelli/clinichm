import { useContext } from 'react';
import { Navigate, useOutlet } from 'react-router-dom';
import { AuthContext } from '../utils/authContext';

interface PrivateRouteProps {
  allowedRoles: string[];
}

export const PrivateRoute = ({ allowedRoles }: PrivateRouteProps) => {
  const { user } = useContext(AuthContext);
  const outlet = useOutlet();

  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) return <Navigate to="/noautorizado" replace />;

  return <>{outlet}</>;
};
