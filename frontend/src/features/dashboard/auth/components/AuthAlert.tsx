import React from 'react';

export const AuthAlert: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <div role="alert" className="rounded-xl border border-error/20 bg-error/10 p-3 text-sm text-error">
      {message}
    </div>
  ) : null;

export default AuthAlert;
