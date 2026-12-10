import { Navigate, Route, Routes } from "react-router-dom";
import { HomePage } from "./pages/HomePage";
import { MoviePage } from "./pages/MoviePage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route
        path="/movie/:id"
        element={<MoviePage key="movie" mediaType="movie" />}
      />
      <Route
        path="/series/:id"
        element={<MoviePage key="series" mediaType="series" />}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
