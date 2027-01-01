// Ends the session and sends the user to the sign-in page with a message.
// Pages call this when the API answers 401: usually eCampus rejected the saved password (changed on
// eCampus), and every retry would be another failed login towards eCampus's 5-a-day account lock.
export function signInAgain(navigate, message) {
    clearSession();
    navigate('/', { replace: true, state: { error: message || 'Please sign in again.' } });
}

// The look (old or new) is kept: the sign-in page matches whichever this browser used last
export function clearSession() {
    ['user', 'credentials', 'auth_token', 'login_type', 'fastMode'].forEach(key => localStorage.removeItem(key));
}
