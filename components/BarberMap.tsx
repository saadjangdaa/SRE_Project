"use client";
import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from "react-leaflet";
import L from "leaflet";

const icon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41], iconAnchor: [12, 41],
});

export type MapShop = { id: string; name: string; lat: number; lng: number; distance_km: number };

export default function BarberMap({ center, shops, onPick }: { center: [number, number]; shops: MapShop[]; onPick: (id: string) => void }) {
  return (
    <MapContainer center={center} zoom={13} className="h-72 w-full rounded-xl" scrollWheelZoom={false}>
      <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <CircleMarker center={center} radius={8} pathOptions={{ color: "#0f766e" }} />
      {shops.map((s) => (
        <Marker key={s.id} position={[s.lat, s.lng]} icon={icon}>
          <Popup>
            <b>{s.name}</b><br />{s.distance_km} km<br />
            <button className="text-teal-700 underline" onClick={() => onPick(s.id)}>View</button>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
