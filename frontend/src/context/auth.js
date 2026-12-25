import { createContext, use } from 'react';

export const AuthContext = createContext(null);
export const useAuth = () => use(AuthContext);

const HOME = { student: '/shops', shopkeeper: '/shop/queue', admin: '/admin' };
export const homeOf = (user) => (user ? HOME[user.role] : '/login');
