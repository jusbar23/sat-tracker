// Satellite tracking and orbit visualization
class SatelliteTracker {
    constructor(map) {
        this.map = map;
        this.satellites = [];
        this.orbits = [];
        this.markers = [];
        this.groundTracks = [];
        this.coverageAreas = [];
        this.updateInterval = null;
        this.userLocation = null;
    }

    // Initialize satellite tracking
    init() {
        this.loadSatellites();
        this.startTracking();
    }

    // Load satellites for current constellation
    loadSatellites() {
        const satellites = getCurrentSatellites();
        const config = getConstellationConfig();
        
        this.satellites = satellites.map(sat => ({
            ...sat,
            satrec: satellite.twoline2satrec(sat.tle1, sat.tle2),
            config: config
        }));
        
        this.updateSatellitePositions();
    }

    // Calculate satellite position at given time
    calculatePosition(satrec, date = new Date()) {
        const positionAndVelocity = satellite.propagate(satrec, date);
        
        if (positionAndVelocity.error) {
            return null;
        }

        const positionEci = positionAndVelocity.position;
        if (!positionEci) return null;

        const gmst = satellite.gstime(date);
        const positionGd = satellite.eciToGeodetic(positionEci, gmst);
        
        return {
            latitude: satellite.degreesLat(positionGd.latitude),
            longitude: satellite.degreesLong(positionGd.longitude),
            altitude: positionGd.height,
            velocity: positionAndVelocity.velocity
        };
    }

    // Update all satellite positions
    updateSatellitePositions() {
        const now = new Date();
        
        // Clear existing markers and paths
        this.clearVisualization();
        
        this.satellites.forEach((sat, index) => {
            const position = this.calculatePosition(sat.satrec, now);
            
            if (position) {
                // Add satellite marker
                this.addSatelliteMarker(sat, position);
                
                // Draw orbit path
                this.drawOrbitPath(sat, now);
                
                // Ground track drawing disabled per user request
                // this.drawGroundTrack(sat, now);
                
                // Draw coverage area if visible
                if (this.userLocation) {
                    this.drawCoverageArea(sat, position);
                }
            }
        });
        
        this.updateStats();
    }

    // Add satellite marker to map
    addSatelliteMarker(sat, position) {
        const icon = L.divIcon({
            className: 'satellite-marker',
            html: `<div style="background: ${sat.config.color}; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 10px ${sat.config.color}; animation: pulse 2s infinite;"></div>`,
            iconSize: [22, 22]
        });
        
        const marker = L.marker([position.latitude, position.longitude], { icon })
            .addTo(this.map)
            .bindPopup(`
                <div class="popup-title">${sat.name}</div>
                <div class="popup-info">
                    <strong>NORAD ID:</strong> ${sat.noradId}<br>
                    <strong>Altitude:</strong> ${position.altitude.toFixed(2)} km<br>
                    <strong>Latitude:</strong> ${position.latitude.toFixed(4)}°<br>
                    <strong>Longitude:</strong> ${position.longitude.toFixed(4)}°<br>
                    <strong>Status:</strong> ${sat.status}
                </div>
            `);
        
        this.markers.push(marker);
    }

    // Draw satellite orbit path
    drawOrbitPath(sat, currentTime) {
        const points = [];
        const period = (2 * Math.PI) / sat.satrec.no; // Orbital period in minutes
        const steps = 100;
        
        for (let i = 0; i <= steps; i++) {
            const time = new Date(currentTime.getTime() + (i * period * 60000 / steps));
            const position = this.calculatePosition(sat.satrec, time);
            
            if (position) {
                points.push([position.latitude, position.longitude]);
            }
        }
        
        if (points.length > 0) {
            const orbit = L.polyline(points, {
                color: sat.config.orbitColor,
                weight: 2,
                opacity: 0.6
            }).addTo(this.map);
            
            this.orbits.push(orbit);
        }
    }

    // Draw ground track
    drawGroundTrack(sat, currentTime) {
        const points = [];
        const duration = 90; // Show 90 minutes of ground track
        const steps = 180;
        
        for (let i = -steps/2; i <= steps/2; i++) {
            const time = new Date(currentTime.getTime() + (i * duration * 60000 / steps));
            const position = this.calculatePosition(sat.satrec, time);
            
            if (position) {
                points.push([position.latitude, position.longitude]);
            }
        }
        
        if (points.length > 0) {
            // Handle antimeridian crossing
            const segments = this.splitAtAntimeridian(points);
            
            segments.forEach(segment => {
                const track = L.polyline(segment, {
                    color: sat.config.groundTrackColor,
                    weight: 1,
                    opacity: 0.8,
                    className: 'satellite-ground-track'
                }).addTo(this.map);
                
                this.groundTracks.push(track);
            });
        }
    }

    // Split polyline at antimeridian
    splitAtAntimeridian(points) {
        const segments = [];
        let currentSegment = [];
        
        for (let i = 0; i < points.length; i++) {
            if (i > 0) {
                const prevLng = points[i - 1][1];
                const currLng = points[i][1];
                
                // Check for antimeridian crossing
                if (Math.abs(currLng - prevLng) > 180) {
                    if (currentSegment.length > 0) {
                        segments.push(currentSegment);
                        currentSegment = [];
                    }
                }
            }
            
            currentSegment.push(points[i]);
        }
        
        if (currentSegment.length > 0) {
            segments.push(currentSegment);
        }
        
        return segments;
    }

    // Draw coverage area
    drawCoverageArea(sat, position) {
        // Calculate coverage radius based on altitude
        // Simplified calculation for demonstration
        const earthRadius = 6371; // km
        const altitude = position.altitude;
        const horizon = Math.sqrt(2 * earthRadius * altitude + altitude * altitude);
        const coverageAngle = (horizon / earthRadius) * (180 / Math.PI);
        
        const coverage = L.circle([position.latitude, position.longitude], {
            radius: coverageAngle * 111000, // Convert degrees to meters (approximate)
            color: '#0066ff', // Blue border to match satellite color
            fillColor: sat.config.coverageColor,
            fillOpacity: 0.1,
            weight: 1,
            opacity: 0.5
        }).addTo(this.map);
        
        this.coverageAreas.push(coverage);
    }

    // Check satellite visibility from user location
    checkVisibility(satPosition, userLat, userLon) {
        if (!satPosition || !userLat || !userLon) return false;
        
        // Calculate distance between satellite and user
        const R = 6371; // Earth radius in km
        const dLat = (satPosition.latitude - userLat) * Math.PI / 180;
        const dLon = (satPosition.longitude - userLon) * Math.PI / 180;
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                  Math.cos(userLat * Math.PI / 180) * Math.cos(satPosition.latitude * Math.PI / 180) *
                  Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        const distance = R * c;
        
        // Calculate horizon distance
        const userAltitude = 0; // Assume sea level
        const horizon = Math.sqrt(2 * R * satPosition.altitude + satPosition.altitude * satPosition.altitude);
        
        return distance <= horizon;
    }

    // Get visible satellites from location
    getVisibleSatellites(lat, lon) {
        const visible = [];
        const now = new Date();
        
        this.satellites.forEach(sat => {
            const position = this.calculatePosition(sat.satrec, now);
            if (position && this.checkVisibility(position, lat, lon)) {
                // Calculate elevation angle
                const elevation = this.calculateElevation(position, lat, lon);
                
                visible.push({
                    ...sat,
                    position,
                    elevation,
                    azimuth: this.calculateAzimuth(position, lat, lon)
                });
            }
        });
        
        return visible.sort((a, b) => b.elevation - a.elevation);
    }

    // Calculate elevation angle
    calculateElevation(satPosition, userLat, userLon) {
        const R = 6371; // Earth radius in km
        const userAlt = 0; // Assume sea level
        
        // Convert to radians
        const lat1 = userLat * Math.PI / 180;
        const lon1 = userLon * Math.PI / 180;
        const lat2 = satPosition.latitude * Math.PI / 180;
        const lon2 = satPosition.longitude * Math.PI / 180;
        
        // Calculate angular distance
        const dLon = lon2 - lon1;
        const cosD = Math.sin(lat1) * Math.sin(lat2) + Math.cos(lat1) * Math.cos(lat2) * Math.cos(dLon);
        const D = Math.acos(Math.min(1, Math.max(-1, cosD)));
        
        // Calculate elevation
        const a = R + userAlt;
        const b = R + satPosition.altitude;
        const c = Math.sqrt(a * a + b * b - 2 * a * b * cosD);
        
        const elevation = Math.acos((c * c + a * a - b * b) / (2 * c * a));
        return 90 - (elevation * 180 / Math.PI);
    }

    // Calculate azimuth
    calculateAzimuth(satPosition, userLat, userLon) {
        const lat1 = userLat * Math.PI / 180;
        const lat2 = satPosition.latitude * Math.PI / 180;
        const dLon = (satPosition.longitude - userLon) * Math.PI / 180;
        
        const y = Math.sin(dLon) * Math.cos(lat2);
        const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
        
        const azimuth = Math.atan2(y, x) * 180 / Math.PI;
        return (azimuth + 360) % 360;
    }

    // Clear all visualization elements
    clearVisualization() {
        this.markers.forEach(marker => this.map.removeLayer(marker));
        this.orbits.forEach(orbit => this.map.removeLayer(orbit));
        this.groundTracks.forEach(track => this.map.removeLayer(track));
        this.coverageAreas.forEach(area => this.map.removeLayer(area));
        
        this.markers = [];
        this.orbits = [];
        this.groundTracks = [];
        this.coverageAreas = [];
    }

    // Start automatic tracking updates
    startTracking() {
        // Update every 5 seconds
        this.updateInterval = setInterval(() => {
            this.updateSatellitePositions();
        }, 5000);
        
        // Initial update
        this.updateSatellitePositions();
    }

    // Stop tracking
    stopTracking() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
        }
    }

    // Update statistics
    updateStats() {
        const totalElement = document.getElementById('totalSatellites');
        const visibleElement = document.getElementById('visibleSatellites');
        const updatedElement = document.getElementById('lastUpdated');
        
        if (totalElement) {
            totalElement.textContent = this.satellites.length;
        }
        
        if (visibleElement && this.userLocation) {
            const visible = this.getVisibleSatellites(
                this.userLocation.lat,
                this.userLocation.lng
            );
            visibleElement.textContent = visible.length;
        }
        
        if (updatedElement) {
            const now = new Date();
            updatedElement.textContent = now.toLocaleTimeString();
        }
    }

    // Set user location
    setUserLocation(lat, lng) {
        this.userLocation = { lat, lng };
        this.updateSatellitePositions();
        return this.getVisibleSatellites(lat, lng);
    }

    // Switch constellation
    switchConstellation(constellation) {
        this.clearVisualization();
        this.loadSatellites();
    }
}