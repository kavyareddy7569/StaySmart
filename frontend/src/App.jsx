 import { useEffect, useState, useRef } from 'react';
import './App.css';
import 'leaflet/dist/leaflet.css';

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap
} from 'react-leaflet';

import { Viewer } from '@photo-sphere-viewer/core';
import '@photo-sphere-viewer/core/index.css';

const API = 'https://staysmart-backend-i3sr.onrender.com/api';

// Convert YouTube links into embeddable links.
function getVideoEmbedUrl(url) {
  if (!url) return '';

  try {
    const parsed = new URL(url);

    if (parsed.hostname.includes('youtu.be')) {
      return `https://www.youtube.com/embed/${parsed.pathname.slice(1)}`;
    }

    if (
      parsed.hostname.includes('youtube.com') &&
      parsed.searchParams.get('v')
    ) {
      return `https://www.youtube.com/embed/${parsed.searchParams.get('v')}`;
    }

    if (
      parsed.hostname.includes('youtube.com') &&
      parsed.pathname.startsWith('/embed/')
    ) {
      return url;
    }

    return '';
  } catch {
    return '';
  }
}

// Automatically adjust the map to show the route.
function RouteMap({ origin, destination, route }) {
  const map = useMap();

  useEffect(() => {
    if (origin && destination) {
      map.fitBounds(
        [
          [origin.lat, origin.lng],
          [destination.lat, destination.lng]
        ],
        { padding: [40, 40] }
      );
    }
  }, [origin, destination, map]);

  return (
    <>
      <Marker position={[origin.lat, origin.lng]}>
        <Popup>Your current location (From)</Popup>
      </Marker>

      <Marker position={[destination.lat, destination.lng]}>
        <Popup>Hostel destination (To)</Popup>
      </Marker>

      {route && (
        <Polyline
          positions={route.coordinates}
          pathOptions={{ color: 'blue', weight: 6 }}
        />
      )}
    </>
  );
}

// GPS and road route component.
function HostelRoute({ hostel }) {
  const [origin, setOrigin] = useState(null);
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const destination = {
    lat: Number(hostel.latitude),
    lng: Number(hostel.longitude)
  };

  const validDestination =
    hostel.latitude !== null &&
    hostel.latitude !== undefined &&
    hostel.latitude !== '' &&
    hostel.longitude !== null &&
    hostel.longitude !== undefined &&
    hostel.longitude !== '' &&
    Number.isFinite(destination.lat) &&
    Number.isFinite(destination.lng);

  async function getDirections() {
    setError('');
    setRoute(null);
    setOrigin(null);
    setLoading(true);

    if (!navigator.geolocation) {
      setError('Your browser does not support GPS location.');
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async position => {
        const start = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };

        setOrigin(start);

        try {
          const url =
            `https://router.project-osrm.org/route/v1/driving/` +
            `${start.lng},${start.lat};${destination.lng},${destination.lat}` +
            `?overview=full&geometries=geojson`;

          const response = await fetch(url);
          const data = await response.json();

          if (!response.ok || data.code !== 'Ok' || !data.routes?.length) {
            throw new Error('No driving route was found.');
          }

          const result = data.routes[0];

          setRoute({
            distance: (result.distance / 1000).toFixed(2),
            duration: Math.round(result.duration / 60),
            coordinates: result.geometry.coordinates.map(
              ([lng, lat]) => [lat, lng]
            )
          });
        } catch (err) {
          setError(err.message || 'Unable to calculate route.');
        } finally {
          setLoading(false);
        }
      },
      error => {
        if (error.code === 1) {
          setError('Please allow location permission in your browser.');
        } else if (error.code === 2) {
          setError('Your current location could not be detected.');
        } else {
          setError('Location request timed out. Please try again.');
        }

        setLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
  }

  if (!validDestination) {
    return <p>Hostel coordinates have not been added by the admin.</p>;
  }

  return (
    <div className="route-section">
      <button
        className="primary-btn"
        onClick={getDirections}
        disabled={loading}
      >
        {loading ? 'Finding Route...' : 'Use My Current Location & Get Directions'}
      </button>

      {loading && <p>Detecting your location and calculating route...</p>}

      {error && <p className="message">{error}</p>}

      {route && (
        <div className="route-info">
          <h3>Journey Details</h3>
          <p><strong>From:</strong> Your current GPS location</p>
          <p><strong>To:</strong> {hostel.name}</p>
          <p><strong>Distance:</strong> {route.distance} km</p>
          <p><strong>Estimated travel time:</strong> {route.duration} minutes</p>
          <p><strong>Travel mode:</strong> Driving</p>
          <small>
            Route and travel time are estimates from the routing service.
            Live traffic is not included.
          </small>
        </div>
      )}

      <div className="details-map">
        <MapContainer
          key={`${origin?.lat || 'destination'}-${destination.lat}-${destination.lng}`}
          center={[destination.lat, destination.lng]}
          zoom={13}
          scrollWheelZoom
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {origin ? (
            <RouteMap
              origin={origin}
              destination={destination}
              route={route}
            />
          ) : (
            <Marker position={[destination.lat, destination.lng]}>
              <Popup>{hostel.name} - Destination</Popup>
            </Marker>
          )}
        </MapContainer>
      </div>

      {origin && (
        <p className="route-note">
          The map shows your starting point and hostel destination.
        </p>
      )}
    </div>
  );
}

function App() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [page, setPage] = useState('home');
  const [previousPage, setPreviousPage] = useState('find');

  const [hostels, setHostels] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [students, setStudents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [complaints, setComplaints] = useState([]);

  const [selectedHostel, setSelectedHostel] = useState(null);
  const [detailsTab, setDetailsTab] = useState('tour');

  const tourContainerRef = useRef(null);

  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [type, setType] = useState('All');
  const [budget, setBudget] = useState('');
  const [authMode, setAuthMode] = useState('login');

  const [auth, setAuth] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student'
  });

  const emptyHostelForm = {
    name: '',
    location: '',
    rent: '',
    hostel_type: 'Boys',
    facilities: '',
    image_url: '',
    latitude: '',
    longitude: '',
    contact_number: '',
    description: '',
    tour_url: '',
    video_url: ''
  };

  const [hostelForm, setHostelForm] = useState(emptyHostelForm);
  const [editingId, setEditingId] = useState(null);

  const [chatMessage, setChatMessage] = useState('');
  const [chatReply, setChatReply] = useState(
    'Hello! I can help you find a suitable hostel.'
  );

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };

  async function request(url, options = {}) {
    const response = await fetch(`${API}${url}`, {
      ...options,
      headers: { ...headers, ...(options.headers || {}) }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Something went wrong');
    }

    return data;
  }

  async function loadHostels() {
    try {
      const data = await request('/hostels');
      setHostels(data);
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function loadWishlist() {
    try {
      setWishlist(await request('/wishlist'));
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function loadAdminData() {
    try {
      const [hostelData, studentData, bookingData] = await Promise.all([
        request('/admin/hostels'),
        request('/admin/students'),
        request('/admin/bookings')
      ]);

      setHostels(hostelData);
      setStudents(studentData);
      setBookings(bookingData);
    } catch (error) {
      setMessage(error.message);
    }
  }
    useEffect(() => {
    if (!user) return;

    if (user.role === 'admin') {
      loadAdminData();
    } else {
      loadHostels();
      loadWishlist();
    }
  }, [user]);

  // Create and destroy the 360-degree viewer.
  useEffect(() => {
    if (
      !selectedHostel ||
      detailsTab !== 'tour' ||
      !selectedHostel.tour_url ||
      !tourContainerRef.current
    ) {
      return;
    }

    let viewer;

    try {
      console.log("Selected hostel tour URL:", selectedHostel.tour_url);

viewer = new Viewer({
  container: viewerRef.current,
  panorama: selectedHostel.tour_url,
  navbar: ['zoom', 'move', 'fullscreen']
});
    } catch (error) {
      console.error('Virtual tour error:', error);
      setMessage('Unable to load the virtual tour.');
    }

    return () => {
      if (viewer) viewer.destroy();
    };
  }, [selectedHostel, detailsTab]);

  async function handleAuth(e) {
    e.preventDefault();
    setMessage('');

    try {
      const endpoint = authMode === 'login' ? '/login' : '/register';

      const body = authMode === 'login'
        ? {
            email: auth.email,
            password: auth.password,
            role: auth.role
          }
        : {
            name: auth.name,
            email: auth.email,
            password: auth.password
          };

      const response = await fetch(`${API}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Login failed');
      }

      if (authMode === 'register') {
        setMessage('Registration successful! Please log in.');
        setAuthMode('login');
        return;
      }

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));

      setToken(data.token);
      setUser(data.user);
      setPage(data.user.role === 'admin' ? 'admin' : 'home');
      setMessage(`Welcome, ${data.user.name}!`);
    } catch (error) {
      setMessage(error.message || 'Unable to connect to backend');
    }
  }

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');

    setToken('');
    setUser(null);
    setPage('home');
    setHostels([]);
    setWishlist([]);
    setSelectedHostel(null);
    setMessage('You have logged out.');
  }

  async function toggleWishlist(hostelId) {
    try {
      const exists = wishlist.some(
        item => Number(item.id) === Number(hostelId)
      );

      if (exists) {
        await request(`/wishlist/${hostelId}`, {
          method: 'DELETE'
        });
      } else {
        await request(`/wishlist/${hostelId}`, {
          method: 'POST'
        });
      }

      await loadWishlist();

      setMessage(
        exists ? 'Removed from wishlist' : 'Added to wishlist'
      );
    } catch (error) {
      setMessage(error.message);
    }
  }

  function updateHostelForm(e) {
    setHostelForm({
      ...hostelForm,
      [e.target.name]: e.target.value
    });
  }

  function resetHostelForm() {
    setHostelForm({ ...emptyHostelForm });
  }

  async function saveHostel(e) {
    e.preventDefault();

    try {
      const url = editingId
        ? `/admin/hostels/${editingId}`
        : '/admin/hostels';

      await request(url, {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(hostelForm)
      });

      setMessage(
        editingId
          ? 'Hostel updated successfully'
          : 'Hostel added. It is waiting for approval.'
      );

      setEditingId(null);
      resetHostelForm();

      await loadAdminData();
      setPage('manage');
    } catch (error) {
      setMessage(error.message);
    }
  }

  function editHostel(hostel) {
    setHostelForm({
      name: hostel.name || '',
      location: hostel.location || '',
      rent: hostel.rent || '',
      hostel_type: hostel.hostel_type || 'Boys',
      facilities: hostel.facilities || '',
      image_url: hostel.image_url || '',
      latitude: hostel.latitude ?? '',
      longitude: hostel.longitude ?? '',
      contact_number: hostel.contact_number || '',
      description: hostel.description || '',
      tour_url: hostel.tour_url || '',
      video_url: hostel.video_url || ''
    });

    setEditingId(hostel.id);
    setPage('add');
  }

  async function approveHostel(id, approved) {
    try {
      await request(`/admin/hostels/${id}/approval`, {
        method: 'PATCH',
        body: JSON.stringify({ approved })
      });

      setMessage(
        approved ? 'Hostel approved' : 'Hostel approval removed'
      );

      await loadAdminData();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function deleteHostel(id) {
    if (!window.confirm('Are you sure you want to delete this hostel?')) {
      return;
    }

    try {
      await request(`/admin/hostels/${id}`, {
        method: 'DELETE'
      });

      setMessage('Hostel deleted');
      await loadAdminData();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function updateBooking(id, status) {
    try {
      await request(`/admin/bookings/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });

      setMessage('Booking status updated');
      await loadAdminData();
    } catch (error) {
      setMessage(error.message);
    }
  }

  function openHostelDetails(hostel) {
    setPreviousPage(page);
    setSelectedHostel(hostel);
    setDetailsTab('tour');
    setPage('details');
  }

  function closeHostelDetails() {
    setSelectedHostel(null);
    setDetailsTab('tour');
    setPage(previousPage);
  }

  function sendChat() {
    const text = chatMessage.toLowerCase();

    if (text.includes('budget') || text.includes('price')) {
      setChatReply(
        'You can filter hostels by monthly rent in Find Hostels.'
      );
    } else if (text.includes('girls')) {
      setChatReply(
        'Choose the Girls filter to see approved girls hostels.'
      );
    } else if (text.includes('boys')) {
      setChatReply(
        'Choose the Boys filter to see approved boys hostels.'
      );
    } else if (text.includes('map') || text.includes('location')) {
      setChatReply(
        'Open Hostel Map to view approved StaySmart listings.'
      );
    } else if (text.includes('booking')) {
      setChatReply(
        'You can request a booking after choosing a room with available beds.'
      );
    } else if (text.includes('tour') || text.includes('video')) {
      setChatReply(
        'Open a hostel and choose its Virtual Tour or Video tab.'
      );
    } else {
      setChatReply(
        'Try asking about hostel prices, boys hostels, girls hostels or locations.'
      );
    }

    setChatMessage('');
  }

  const visibleHostels = hostels.filter(hostel => {
    const matchesSearch =
      `${hostel.name} ${hostel.location}`
        .toLowerCase()
        .includes(search.toLowerCase());

    const matchesType =
      type === 'All' || hostel.hostel_type === type;

    const matchesBudget =
      !budget || Number(hostel.rent) <= Number(budget);

    return matchesSearch && matchesType && matchesBudget;
  });

  const displayedHostels =
    page === 'wishlist' ? wishlist : visibleHostels;

  if (!user) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="brand-logo">StaySmart</div>

          <h1>
            {authMode === 'login' ? 'Welcome Back!' : 'Create Account'}
          </h1>

          <p>Find a comfortable place to stay.</p>

          <form onSubmit={handleAuth}>
            {authMode === 'register' && (
              <input
                placeholder="Full name"
                value={auth.name}
                onChange={e =>
                  setAuth({ ...auth, name: e.target.value })
                }
                required
              />
            )}

            <input
              type="email"
              placeholder="Email address"
              value={auth.email}
              onChange={e =>
                setAuth({ ...auth, email: e.target.value })
              }
              required
            />

            <input
              type="password"
              placeholder="Password (minimum 8 characters)"
              value={auth.password}
              onChange={e =>
                setAuth({ ...auth, password: e.target.value })
              }
              minLength="8"
              required
            />

            {authMode === 'login' && (
              <select
                value={auth.role}
                onChange={e =>
                  setAuth({ ...auth, role: e.target.value })
                }
              >
                <option value="student">Student Login</option>
                <option value="admin">Admin Login</option>
              </select>
            )}

            <button className="primary-btn" type="submit">
              {authMode === 'login' ? 'Login' : 'Register'}
            </button>
          </form>

          <p>
            {authMode === 'login'
              ? "Don't have an account?"
              : 'Already have an account?'}

            <button
              className="link-btn"
              onClick={() => {
                setAuthMode(
                  authMode === 'login' ? 'register' : 'login'
                );
                setMessage('');
              }}
            >
              {authMode === 'login' ? 'Create account' : 'Login'}
            </button>
          </p>

          {message && <div className="message">{message}</div>}
        </div>
      </div>
    );
  }
    // ADMIN PORTAL
  if (user.role === 'admin') {
    return (
      <div className="app-shell">
        <header className="topbar">
          <div className="brand-logo">StaySmart Admin</div>
          <div>Welcome, {user.name}</div>
          <button className="logout-btn" onClick={logout}>
            Logout
          </button>
        </header>

        <div className="admin-layout">
          <aside className="sidebar">
            <button onClick={() => {
              setPage('admin');
              loadAdminData();
            }}>
              Dashboard
            </button>

            <button onClick={() => {
              setEditingId(null);
              resetHostelForm();
              setPage('add');
            }}>
              + Add Hostel
            </button>

            <button onClick={() => {
              setPage('manage');
              loadAdminData();
            }}>
              Manage Hostels
            </button>

            <button onClick={() => {
              setPage('students');
              loadAdminData();
            }}>
              Students
            </button>

            <button onClick={() => {
              setPage('adminBookings');
              loadAdminData();
            }}>
              Bookings
            </button>
          </aside>

          <main className="main-content">
            {message && <div className="message">{message}</div>}

            {page === 'admin' && (
              <>
                <h1>Admin Dashboard</h1>
                <p>Manage your StaySmart platform.</p>

                <div className="stats-grid">
                  <div className="stat-card">
                    <h2>{hostels.length}</h2>
                    <p>Total Hostels</p>
                  </div>

                  <div className="stat-card">
                    <h2>
                      {hostels.filter(h => Boolean(h.is_approved)).length}
                    </h2>
                    <p>Approved Hostels</p>
                  </div>

                  <div className="stat-card">
                    <h2>{students.length}</h2>
                    <p>Students</p>
                  </div>

                  <div className="stat-card">
                    <h2>{bookings.length}</h2>
                    <p>Bookings</p>
                  </div>
                </div>

                <h2>Welcome to your management portal</h2>
                <p>
                  Add hostel listings, approve properties and manage student bookings.
                </p>
              </>
            )}

            {page === 'add' && (
              <>
                <h1>{editingId ? 'Edit Hostel' : 'Add New Hostel'}</h1>
                <p>This page is only available to administrators.</p>

                <form className="hostel-form" onSubmit={saveHostel}>
                  <input
                    name="name"
                    placeholder="Hostel name"
                    value={hostelForm.name}
                    onChange={updateHostelForm}
                    required
                  />

                  <input
                    name="location"
                    placeholder="Full location"
                    value={hostelForm.location}
                    onChange={updateHostelForm}
                    required
                  />

                  <input
                    name="rent"
                    type="number"
                    min="1"
                    placeholder="Monthly rent (₹)"
                    value={hostelForm.rent}
                    onChange={updateHostelForm}
                    required
                  />

                  <select
                    name="hostel_type"
                    value={hostelForm.hostel_type}
                    onChange={updateHostelForm}
                  >
                    <option>Boys</option>
                    <option>Girls</option>
                  </select>

                  <input
                    name="facilities"
                    placeholder="Facilities (Wi-Fi, food, laundry...)"
                    value={hostelForm.facilities}
                    onChange={updateHostelForm}
                  />

                  <label>Hostel Photo URL</label>
                  <input
                    name="image_url"
                    placeholder="Hostel image URL"
                    value={hostelForm.image_url}
                    onChange={updateHostelForm}
                  />

                  <label>360° Room Panorama Image URL</label>
                  <input
                    name="tour_url"
                    placeholder="360 degree panorama URL"
                    value={hostelForm.tour_url}
                    onChange={updateHostelForm}
                  />

                  <label>Room Video URL (MP4 or YouTube)</label>
                  <input
                    name="video_url"
                    placeholder="Room video URL"
                    value={hostelForm.video_url}
                    onChange={updateHostelForm}
                  />

                  <input
                    name="latitude"
                    type="number"
                    step="any"
                    placeholder="Latitude"
                    value={hostelForm.latitude}
                    onChange={updateHostelForm}
                  />

                  <input
                    name="longitude"
                    type="number"
                    step="any"
                    placeholder="Longitude"
                    value={hostelForm.longitude}
                    onChange={updateHostelForm}
                  />

                  <input
                    name="contact_number"
                    placeholder="Contact number"
                    value={hostelForm.contact_number}
                    onChange={updateHostelForm}
                  />

                  <textarea
                    name="description"
                    placeholder="Hostel description"
                    value={hostelForm.description}
                    onChange={updateHostelForm}
                  />

                  <button className="primary-btn" type="submit">
                    {editingId ? 'Update Hostel' : 'Save Hostel'}
                  </button>

                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      setEditingId(null);
                      resetHostelForm();
                      setPage('manage');
                    }}
                  >
                    Cancel
                  </button>
                </form>
              </>
            )}

            {page === 'manage' && (
              <>
                <h1>Manage Hostels</h1>

                {hostels.map(hostel => (
                  <div className="admin-hostel-row" key={hostel.id}>
                    <div>
                      <h3>{hostel.name}</h3>
                      <p>
                        {hostel.location} · ₹{hostel.rent} · {hostel.hostel_type}
                      </p>

                      <span className={
                        hostel.is_approved ? 'approved' : 'pending'
                      }>
                        {hostel.is_approved
                          ? 'Approved'
                          : 'Waiting for approval'}
                      </span>
                    </div>

                    <div className="action-buttons">
                      <button onClick={() => editHostel(hostel)}>
                        Edit
                      </button>

                      <button onClick={() =>
                        approveHostel(
                          hostel.id,
                          !Boolean(hostel.is_approved)
                        )
                      }>
                        {hostel.is_approved ? 'Unapprove' : 'Approve'}
                      </button>

                      <button
                        className="danger-btn"
                        onClick={() => deleteHostel(hostel.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}

            {page === 'students' && (
              <>
                <h1>Registered Students</h1>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Registered</th>
                      </tr>
                    </thead>

                    <tbody>
                      {students.map(student => (
                        <tr key={student.id}>
                          <td>{student.name}</td>
                          <td>{student.email}</td>
                          <td>
                            {new Date(student.created_at).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {page === 'adminBookings' && (
              <>
                <h1>Booking Management</h1>

                {bookings.map(booking => (
                  <div className="admin-hostel-row" key={booking.id}>
                    <div>
                      <h3>{booking.hostel_name}</h3>
                      <p>{booking.student_name} · {booking.email}</p>
                      <p>₹{booking.total_amount} · {booking.booking_status}</p>
                    </div>

                    <select
                      value={booking.booking_status}
                      onChange={e =>
                        updateBooking(booking.id, e.target.value)
                      }
                    >
                      <option>Pending</option>
                      <option>Confirmed</option>
                      <option>Cancelled</option>
                      <option>Completed</option>
                    </select>
                  </div>
                ))}
              </>
            )}
          </main>
        </div>
      </div>
    );
  }
    // STUDENT PORTAL
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-logo">StaySmart</div>
        <span>Welcome, {user.name}</span>
        <button className="logout-btn" onClick={logout}>
          Logout
        </button>
      </header>

      <nav className="student-nav">
        <button onClick={() => setPage('home')}>Home</button>
        <button onClick={() => setPage('find')}>Find Hostels</button>
        <button onClick={() => setPage('wishlist')}>My Wishlist</button>
        <button onClick={() => setPage('map')}>Hostel Map</button>
        <button onClick={() => setPage('bookings')}>My Bookings</button>
        <button onClick={() => setPage('prediction')}>Price Prediction</button>
        <button onClick={() => setPage('chat')}>AI Assistant</button>
        <button onClick={() => setPage('complaint')}>Support</button>
      </nav>

      <main className="main-content">
        {message && <div className="message">{message}</div>}

        {page === 'home' && (
          <section className="hero">
            <h1>Find Your Perfect Hostel with StaySmart</h1>
            <p>
              Discover comfortable, affordable and verified hostel listings.
            </p>
            <button
              className="primary-btn"
              onClick={() => setPage('find')}
            >
              Explore Hostels
            </button>
          </section>
        )}

        {(page === 'find' || page === 'wishlist') && (
          <>
            <h1>{page === 'wishlist' ? 'My Wishlist' : 'Find Your Hostel'}</h1>

            {page === 'find' && (
              <div className="filter-bar">
                <input
                  placeholder="Search hostel or location..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />

                <select
                  value={type}
                  onChange={e => setType(e.target.value)}
                >
                  <option>All</option>
                  <option>Boys</option>
                  <option>Girls</option>
                </select>

                <input
                  type="number"
                  placeholder="Maximum rent ₹"
                  value={budget}
                  onChange={e => setBudget(e.target.value)}
                />

                <button onClick={loadHostels}>Refresh</button>
              </div>
            )}

            <div className="hostel-grid">
              {displayedHostels.map(hostel => (
                <article className="hostel-card" key={hostel.id}>
                  {hostel.image_url ? (
                    <img
                      src={hostel.image_url}
                      alt={hostel.name}
                      onError={e => {
                        e.currentTarget.style.display = 'none';
                        e.currentTarget.nextElementSibling.style.display = 'flex';
                      }}
                    />
                  ) : null}

                  <div
                    className="hostel-placeholder"
                    style={{
                      display: hostel.image_url ? 'none' : 'flex'
                    }}
                  >
                    StaySmart Hostel
                  </div>

                  <div className="hostel-card-content">
                    <span className="hostel-type">
                      {hostel.hostel_type}
                    </span>

                    <h2>{hostel.name}</h2>
                    <p>{hostel.location}</p>
                    <h3>₹{hostel.rent} / month</h3>
                    <p>{hostel.facilities}</p>

                    <button onClick={() => toggleWishlist(hostel.id)}>
                      {wishlist.some(
                        item => Number(item.id) === Number(hostel.id)
                      )
                        ? '♥ Saved'
                        : '♡ Add to Wishlist'}
                    </button>

                    <button onClick={() => openHostelDetails(hostel)}>
                      View Details
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {displayedHostels.length === 0 && (
              <p>No hostels found. Try changing your filters.</p>
            )}
          </>
        )}

        {/* Separate Hostel Details Page */}
        {page === 'details' && selectedHostel && (
          <section className="hostel-details-page">
            <button className="back-btn" onClick={closeHostelDetails}>
              ← Back to Hostels
            </button>

            <div className="details-heading">
              <span className="hostel-type">
                {selectedHostel.hostel_type}
              </span>
              <h1>{selectedHostel.name}</h1>
              <h2>₹{selectedHostel.rent} / month</h2>
              <p>{selectedHostel.location}</p>
            </div>

            <div className="details-information">
              <h2>Hostel Information</h2>
              <p>
                <strong>Hostel Type:</strong> {selectedHostel.hostel_type}
              </p>
              <p>
                <strong>Location:</strong> {selectedHostel.location}
              </p>
              <p>
                <strong>Monthly Rent:</strong> ₹{selectedHostel.rent}
              </p>
              <p>
                <strong>Facilities:</strong>{' '}
                {selectedHostel.facilities || 'Not provided'}
              </p>
              <p>
                <strong>Description:</strong>{' '}
                {selectedHostel.description || 'No description available.'}
              </p>
              <p>
                <strong>Contact:</strong>{' '}
                {selectedHostel.contact_number || 'Not provided'}
              </p>
            </div>

            <h2 className="details-section-title">
              Explore This Hostel
            </h2>

            <div className="details-action-buttons">
              <button
                className={detailsTab === 'tour' ? 'active-tab' : ''}
                onClick={() => setDetailsTab('tour')}
              >
                360° Virtual Tour
              </button>

              <button
                className={detailsTab === 'video' ? 'active-tab' : ''}
                onClick={() => setDetailsTab('video')}
              >
                Room Video
              </button>

              <button
                className={detailsTab === 'map' ? 'active-tab' : ''}
                onClick={() => setDetailsTab('map')}
              >
                Route Map
              </button>
            </div>

            <div className="details-media-panel">
              {detailsTab === 'tour' && (
                <>
                  <h2>360° Virtual Room Tour</h2>

                  {selectedHostel.tour_url ? (
                    <div
                      ref={tourContainerRef}
                      className="tour-viewer"
                    />
                  ) : (
                    <p>No 360° room panorama uploaded yet.</p>
                  )}

                  <small>
                    Drag the panorama to look around and use the viewer
                    controls to zoom.
                  </small>
                </>
              )}

              {detailsTab === 'video' && (
                <>
                  <h2>Hostel Room Video</h2>

                  {selectedHostel.video_url ? (
                    getVideoEmbedUrl(selectedHostel.video_url) ? (
                      <iframe
                        className="hostel-video"
                        src={getVideoEmbedUrl(selectedHostel.video_url)}
                        title="Hostel room video"
                        allowFullScreen
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      />
                    ) : (
                      <video
                        className="hostel-video"
                        src={selectedHostel.video_url}
                        controls
                        playsInline
                      >
                        Your browser does not support video playback.
                      </video>
                    )
                  ) : (
                    <p>No room video uploaded yet.</p>
                  )}
                </>
              )}

              {detailsTab === 'map' && (
                <>
                  <h2>Directions to Hostel</h2>
                  <HostelRoute hostel={selectedHostel} />
                </>
              )}
            </div>
          </section>
        )}

        {page === 'map' && (
          <>
            <h1>StaySmart Hostel Map</h1>
            <p>Only approved hostels added to StaySmart are shown here.</p>

            <div className="map-box">
              <MapContainer
                center={[17.385, 78.4867]}
                zoom={11}
                scrollWheelZoom
              >
                <TileLayer
                  attribution="&copy; OpenStreetMap contributors"
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                {hostels
                  .filter(h =>
                    h.latitude != null &&
                    h.latitude !== '' &&
                    h.longitude != null &&
                    h.longitude !== ''
                  )
                  .map(hostel => (
                    <Marker
                      key={hostel.id}
                      position={[
                        Number(hostel.latitude),
                        Number(hostel.longitude)
                      ]}
                    >
                      <Popup>
                        <strong>{hostel.name}</strong>
                        <br />
                        {hostel.location}
                        <br />
                        ₹{hostel.rent} / month
                        <br />
                        <button onClick={() => openHostelDetails(hostel)}>
                          View Details
                        </button>
                      </Popup>
                    </Marker>
                  ))}
              </MapContainer>
            </div>
          </>
        )}

        {page === 'bookings' && (
          <BookingsPage request={request} />
        )}

        {page === 'prediction' && (
          <PricePrediction />
        )}

        {page === 'chat' && (
          <section className="simple-panel">
            <h1>StaySmart Assistant</h1>
            <p>{chatReply}</p>

            <div className="chat-controls">
              <input
                value={chatMessage}
                onChange={e => setChatMessage(e.target.value)}
                placeholder="Ask about hostels..."
              />

              <button
                className="primary-btn"
                onClick={sendChat}
              >
                Send
              </button>
            </div>

            <small>
              This is a rule-based chatbot demo, not a connected AI model yet.
            </small>
          </section>
        )}

        {page === 'complaint' && (
          <ComplaintPage request={request} />
        )}
      </main>
    </div>
  );
}
function BookingsPage({ request }) {
  const [bookings, setBookings] = useState([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    request('/bookings')
      .then(setBookings)
      .catch(error => setMessage(error.message));
  }, []);

  async function cancelBooking(id) {
    try {
      await request(`/bookings/${id}/cancel`, {
        method: 'PATCH'
      });

      setMessage('Booking cancelled');
      setBookings(await request('/bookings'));
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <section>
      <h1>My Bookings</h1>

      {message && <p className="message">{message}</p>}

      {bookings.map(booking => (
        <div className="admin-hostel-row" key={booking.id}>
          <div>
            <h3>{booking.hostel_name}</h3>
            <p>
              {booking.location} · {booking.room_type || 'Room'}
            </p>
            <p>
              ₹{booking.total_amount} · {booking.booking_status}
            </p>
          </div>

          {booking.booking_status === 'Pending' && (
            <button
              className="danger-btn"
              onClick={() => cancelBooking(booking.id)}
            >
              Cancel
            </button>
          )}
        </div>
      ))}

      {bookings.length === 0 && <p>No bookings yet.</p>}
    </section>
  );
}

function PricePrediction() {
  const [location, setLocation] = useState('Hyderabad');
  const [room, setRoom] = useState('Sharing');
  const [prediction, setPrediction] = useState(null);

  function predict() {
    const base = {
      Sharing: 5000,
      Double: 7500,
      Single: 11000
    };

    const cityFactor = location.toLowerCase().includes('madhapur')
      ? 1.25
      : 1;

    setPrediction(Math.round(base[room] * cityFactor));
  }

  return (
    <section className="simple-panel">
      <h1>Hostel Price Estimator</h1>
      <p>
        Estimate a monthly hostel rent based on location and room type.
      </p>

      <input
        value={location}
        onChange={e => setLocation(e.target.value)}
        placeholder="Enter location"
      />

      <select
        value={room}
        onChange={e => setRoom(e.target.value)}
      >
        <option>Sharing</option>
        <option>Double</option>
        <option>Single</option>
      </select>

      <button className="primary-btn" onClick={predict}>
        Estimate Price
      </button>

      {prediction !== null && (
        <h2>
          Estimated monthly rent: ₹
          {prediction.toLocaleString('en-IN')}
        </h2>
      )}

      <small>
        This is a sample formula, not a trained machine-learning model.
      </small>
    </section>
  );
}

function ComplaintPage({ request }) {
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [message, setMessage] = useState('');

  async function submit(e) {
    e.preventDefault();

    try {
      await request('/complaints', {
        method: 'POST',
        body: JSON.stringify({ subject, description })
      });

      setMessage('Your complaint has been submitted.');
      setSubject('');
      setDescription('');
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <section className="simple-panel">
      <h1>Student Support</h1>

      <form onSubmit={submit}>
        <input
          value={subject}
          onChange={e => setSubject(e.target.value)}
          placeholder="Complaint subject"
          required
        />

        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Describe your issue"
          required
        />

        <button className="primary-btn" type="submit">
          Submit Complaint
        </button>
      </form>

      {message && <p className="message">{message}</p>}
    </section>
  );
}

export default App;