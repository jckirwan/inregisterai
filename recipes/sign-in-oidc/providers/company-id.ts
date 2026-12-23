import { signIn } from '../server/sign-in.ts';

const { adapter } = signIn;

export const token = adapter.token;
export const refresh = adapter.refresh;
export const signOut = adapter.signOut;
export const subject = adapter.subject;
export const justRenewed = adapter.justRenewed;
