export default function Login() {
  const loginWithGoogle = () => {
    window.location.href = "http://localhost:8000/auth/google/login";
  };

  return (
    <div className="login-card">
      <h2>CircularIQ</h2>
      <button onClick={loginWithGoogle} className="google-btn">
        Sign in with Google
      </button>
      <a href="/guest">Login as Guest</a>
    </div>
  );
}
