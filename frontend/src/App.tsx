import { Route, Routes } from "react-router-dom";
import NavBar from "./components/NavBar";
import EventListPage from "./pages/EventListPage";
import EventFormPage from "./pages/EventFormPage";
import EventDetailPage from "./pages/EventDetailPage";
import ChannelListPage from "./pages/ChannelListPage";
import ChannelFormPage from "./pages/ChannelFormPage";

export default function App() {
  return (
    <div className="app">
      <NavBar />
      <main className="page">
        <Routes>
          <Route path="/" element={<EventListPage />} />
          <Route path="/events/new" element={<EventFormPage />} />
          <Route path="/events/:eventId" element={<EventDetailPage />} />
          <Route path="/events/:eventId/edit" element={<EventFormPage />} />
          <Route path="/channels" element={<ChannelListPage />} />
          <Route path="/channels/new" element={<ChannelFormPage />} />
          <Route path="/channels/:channelId" element={<ChannelFormPage />} />
        </Routes>
      </main>
    </div>
  );
}
