import { useEffect } from 'react';

import { useNavigate } from 'react-router-dom';

export const usePermissionRedirect = (
  permissions: string[],
  requiredPermission: string,
  redirectTo = '/403'
) => {
  const navigate = useNavigate();
  const hasAccess = permissions?.length
    ? permissions.includes(requiredPermission)
    : false;

  useEffect(() => {
    if (!hasAccess) {
      navigate(redirectTo);
    }
  }, [hasAccess, navigate, redirectTo]);

  return hasAccess;
};
