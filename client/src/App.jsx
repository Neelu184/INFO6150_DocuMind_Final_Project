import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
// import Dashboard from './pages/Dashboard';
// import Documents from './pages/Documents';
// import Upload from './pages/Upload';
// import DocumentDetail from './pages/DocumentDetail';
// import Assistant from './pages/Assistant';
// import ReviewQueue from './pages/ReviewQueue';
import AdminUsers from './pages/AdminUsers';
import AdminAnalytics from './pages/AdminAnalytics';
import Profile from './pages/Profile';
import { useAuth } from './context/AuthContext';

const Home = () => { const { user } = useAuth(); return <Navigate to={user ? '/dashboard' : '/login'} replace />; };

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          {/* <Route path="/dashboard" element={<Dashboard />} /> */}
          {/* <Route path="/documents" element={<Documents />} /> */}
          {/* <Route path="/documents/:id" element={<DocumentDetail />} /> */}
          {/* <Route path="/upload" element={<Upload />} /> */}
          {/* <Route path="/assistant" element={<Assistant />} /> */}
          <Route path="/profile" element={<Profile />} />
          <Route element={<ProtectedRoute roles={['manager', 'admin']} />}>
            {/* <Route path="/review" element={<ReviewQueue />} /> */}
          </Route>
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/analytics" element={<AdminAnalytics />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<div className="p-10 text-center"><h1 className="text-3xl font-bold">Page not found</h1><a className="btn-primary mt-4" href="/">Back to DocuMind</a></div>} />
    </Routes>
  );
}
