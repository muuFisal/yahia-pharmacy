import React from 'react';
import { DashboardLayout } from './DashboardLayout';

/** The dashboard auth shell without the chrome, for pages that print (the order invoice). */
export const BareDashboardLayout: React.FC = () => <DashboardLayout bare />;

export default BareDashboardLayout;
