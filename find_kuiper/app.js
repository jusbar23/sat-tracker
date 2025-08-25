// Main application
class SatelliteApp {
    constructor() {
        this.map = null;
        this.tracker = null;
        this.userLocationMarker = null;
        this.geocodingCache = new Map();
    }

    // Initialize the application
    async init() {
        this.setupMap();
        
        // Update TLE data from API before setting up the tracker
        try {
            const tleUpdated = await updateSatelliteTLE();
            console.log(`TLE data ${tleUpdated ? 'successfully updated' : 'using static data'}`);
        } catch (error) {
            console.error('Failed to update TLE data:', error);
        }
        
        this.setupTracker();
        this.setupEventListeners();
        this.updateTitle();
    }

    // Setup the Leaflet map
    setupMap() {
        // Initialize map centered on world view
        this.map = L.map('map').setView([20, 0], 2);

        // Add OpenStreetMap tile layer
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 18
        }).addTo(this.map);

        // Add dark mode tile layer option
        const darkLayer = L.tileLayer('https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png', {
            attribution: '© Stadia Maps, © OpenMapTiles, © OpenStreetMap contributors',
            maxZoom: 18
        });

        // Layer control
        const baseLayers = {
            'Standard': this.map._layers[Object.keys(this.map._layers)[0]],
            'Dark': darkLayer
        };
        
        L.control.layers(baseLayers).addTo(this.map);
    }

    // Setup satellite tracker
    setupTracker() {
        this.tracker = new SatelliteTracker(this.map);
        this.tracker.init();
    }

    // Setup event listeners
    setupEventListeners() {
        // Search button
        const searchBtn = document.getElementById('searchBtn');
        if (searchBtn) {
            searchBtn.addEventListener('click', () => this.handleSearch());
        }

        // Enter key in search input
        const locationInput = document.getElementById('locationInput');
        if (locationInput) {
            locationInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.handleSearch();
                }
            });
        }

        // Use location button
        const useLocationBtn = document.getElementById('useLocationBtn');
        if (useLocationBtn) {
            useLocationBtn.addEventListener('click', () => this.useCurrentLocation());
        }

    }

    // Handle search functionality
    async handleSearch() {
        const input = document.getElementById('locationInput');
        if (!input || !input.value.trim()) {
            this.showError('Please enter a location');
            return;
        }

        const query = input.value.trim();
        this.setLoading(true);

        try {
            let lat, lng;

            // Check if input is coordinates (lat, lon format)
            const coordMatch = query.match(/^(-?\d+\.?\d*),\s*(-?\d+\.?\d*)$/);
            if (coordMatch) {
                lat = parseFloat(coordMatch[1]);
                lng = parseFloat(coordMatch[2]);
                
                if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
                    throw new Error('Invalid coordinates range');
                }
            } else {
                // Geocode location name
                const coords = await this.geocodeLocation(query);
                lat = coords.lat;
                lng = coords.lng;
            }

            await this.showLocation(lat, lng, query);

        } catch (error) {
            this.showError(`Error finding location: ${error.message}`);
        } finally {
            this.setLoading(false);
        }
    }

    // Geocode location using Nominatim API
    async geocodeLocation(locationName) {
        // Check cache first
        if (this.geocodingCache.has(locationName)) {
            return this.geocodingCache.get(locationName);
        }

        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(locationName)}&limit=1`;
        
        try {
            const response = await fetch(url);
            const data = await response.json();

            if (data.length === 0) {
                throw new Error('Location not found');
            }

            const coords = {
                lat: parseFloat(data[0].lat),
                lng: parseFloat(data[0].lon)
            };

            // Cache the result
            this.geocodingCache.set(locationName, coords);
            
            return coords;
        } catch (error) {
            throw new Error('Geocoding service unavailable');
        }
    }

    // Use current location
    useCurrentLocation() {
        if (!navigator.geolocation) {
            this.showError('Geolocation not supported by your browser');
            return;
        }

        this.setLoading(true);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                this.showLocation(lat, lng, 'Your Location');
                this.setLoading(false);
            },
            (error) => {
                this.showError('Unable to get your location');
                this.setLoading(false);
            },
            {
                timeout: 10000,
                enableHighAccuracy: true
            }
        );
    }

    // Show location on map and find visible satellites
    async showLocation(lat, lng, locationName) {
        // Remove existing user location marker
        if (this.userLocationMarker) {
            this.map.removeLayer(this.userLocationMarker);
        }

        // Add user location marker
        this.userLocationMarker = L.marker([lat, lng], {
            icon: L.divIcon({
                className: 'user-location-marker',
                html: '📍',
                iconSize: [20, 20]
            })
        })
        .addTo(this.map)
        .bindPopup(`<strong>${locationName}</strong><br>Lat: ${lat.toFixed(4)}°<br>Lng: ${lng.toFixed(4)}°`);

        // Center map on location
        this.map.setView([lat, lng], 6);

        // Find visible satellites
        const visibleSatellites = this.tracker.setUserLocation(lat, lng);
        this.displayResults(visibleSatellites, locationName);
    }

    // Display search results
    displayResults(visibleSatellites, locationName) {
        const resultsSection = document.getElementById('resultsSection');
        const satelliteList = document.getElementById('satelliteList');

        if (!resultsSection || !satelliteList) return;

        // Clear previous results
        satelliteList.innerHTML = '';

        if (visibleSatellites.length === 0) {
            satelliteList.innerHTML = '<p>No satellites visible from this location at the current time.</p>';
        } else {
            visibleSatellites.forEach(sat => {
                const card = this.createSatelliteCard(sat);
                satelliteList.appendChild(card);
            });
        }

        resultsSection.classList.remove('hidden');
    }

    // Create satellite card element
    createSatelliteCard(satellite) {
        const card = document.createElement('div');
        card.className = 'satellite-card';
        
        const nextPass = this.calculateNextPass(satellite);
        
        card.innerHTML = `
            <div class="satellite-name">${satellite.name}</div>
            <div class="satellite-info">
                <strong>Elevation:</strong> ${satellite.elevation.toFixed(1)}°<br>
                <strong>Azimuth:</strong> ${satellite.azimuth.toFixed(1)}°<br>
                <strong>Altitude:</strong> ${satellite.position.altitude.toFixed(0)} km<br>
                <strong>Status:</strong> ${satellite.status}<br>
                ${nextPass ? `<strong>Next Pass:</strong> ${nextPass}` : ''}
            </div>
        `;

        // Add click handler to center map on satellite
        card.addEventListener('click', () => {
            this.map.setView([satellite.position.latitude, satellite.position.longitude], 8);
        });

        return card;
    }

    // Calculate next pass time (simplified)
    calculateNextPass(satellite) {
        // This is a simplified calculation
        // In a real application, you'd calculate the actual next pass time
        const now = new Date();
        const nextPass = new Date(now.getTime() + Math.random() * 24 * 60 * 60 * 1000);
        return nextPass.toLocaleString();
    }


    // Update page title based on constellation
    updateTitle() {
        const titleElement = document.getElementById('satelliteTitle');
        
        if (titleElement) {
            titleElement.textContent = 'Find Amazon Kuiper';
        }
        
        document.title = 'Find Amazon Kuiper Satellites';
    }

    // Show error message
    showError(message) {
        // Create or update error message
        let errorDiv = document.querySelector('.error-message');
        
        if (!errorDiv) {
            errorDiv = document.createElement('div');
            errorDiv.className = 'error-message';
            errorDiv.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                background: #ff4444;
                color: white;
                padding: 1rem;
                border-radius: 4px;
                z-index: 1000;
                max-width: 300px;
            `;
            document.body.appendChild(errorDiv);
        }
        
        errorDiv.textContent = message;
        
        // Auto-hide after 5 seconds
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.parentNode.removeChild(errorDiv);
            }
        }, 5000);
    }

    // Set loading state
    setLoading(loading) {
        const searchBtn = document.getElementById('searchBtn');
        const useLocationBtn = document.getElementById('useLocationBtn');
        
        if (searchBtn) {
            searchBtn.disabled = loading;
            searchBtn.innerHTML = loading ? 
                '<span class="loading"></span> Searching...' : 
                'Find Satellites';
        }
        
        if (useLocationBtn) {
            useLocationBtn.disabled = loading;
        }
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', async () => {
    const app = new SatelliteApp();
    await app.init();
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SatelliteApp;
}