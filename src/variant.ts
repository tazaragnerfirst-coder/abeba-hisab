import Constants from 'expo-constants';

/** True in the owner app (built with APP_VARIANT=owner), false in the worker app. */
export const OWNER = Constants.expoConfig?.extra?.variant === 'owner';
