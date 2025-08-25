// Satellite constellation configurations
const CONSTELLATION_CONFIG = {
    ast: {
        name: 'AST SpaceMobile',
        color: '#0066ff',         // Blue for satellite markers
        orbitColor: '#003366',    // Dark blue for orbit lines
        groundTrackColor: '#4d94ff', // Light blue for ground tracks
        coverageColor: 'rgba(0, 102, 255, 0.2)', // Transparent blue for coverage areas
        satellites: []
    },
    kuiper: {
        name: 'Project Kuiper',
        color: '#00ffff',
        orbitColor: '#00ffff',
        groundTrackColor: '#ff00ff',
        coverageColor: 'rgba(0, 255, 255, 0.2)',
        satellites: []
    }
};

// CelesTrak API endpoints for TLE data
const TLE_API = {
    // Endpoint for specific satellite by NORAD ID
    bySatelliteId: 'https://celestrak.org/NORAD/elements/gp.php?CATNR=',
    // Endpoint for satellites by name pattern
    byName: 'https://celestrak.org/NORAD/elements/gp.php?NAME=',
    // Format parameter
    format: '&FORMAT=TLE'
};

// Cache configuration
const TLE_CACHE = {
    data: null,
    timestamp: null,
    // Cache expiration time in milliseconds (6 hours)
    expirationTime: 6 * 60 * 60 * 1000
};

// Initial TLE data for AST SpaceMobile satellites
// This will be updated with real data from the API
const AST_SATELLITES = [
    {
        name: 'BlueWalker 3',
        noradId: '53807',
        tle1: '1 53807U 22111AL  25236.58824450  .00004045  00000+0  13300-3 0  9996',
        tle2: '2 53807  53.2332 342.1645 0007027 353.2929   6.7979 15.33862119164612',
        launched: '2022-09-10',
        status: 'active'
    },
    {
        name: 'BlueBird 1',
        noradId: '61047',
        tle1: '1 61047U 24163C   25236.97067245  .00002315  00000+0  11892-3 0  9996',
        tle2: '2 61047  52.9672 231.6020 0009961 316.1773  43.8430 15.20603665 52685',
        launched: '2024-09-12',
        status: 'active'
    },
    {
        name: 'BlueBird 2',
        noradId: '61048',
        tle1: '1 61048U 24163D   25236.23083910  .00002123  00000+0  11039-3 0  9993',
        tle2: '2 61048  52.9773 234.9393 0009770 323.0159  37.0161 15.20579932 52573',
        launched: '2024-09-12',
        status: 'active'
    },
    {
        name: 'BlueBird 3',
        noradId: '61045',
        tle1: '1 61045U 24163A   25236.19821162  .00001890  00000+0  10003-3 0  9994',
        tle2: '2 61045  52.9710 235.4118 0010032 315.2298  44.7886 15.20523536 52570',
        launched: '2024-09-12',
        status: 'active'
    },
    {
        name: 'BlueBird 4',
        noradId: '61049',
        tle1: '1 61049U 24163E   25236.34616760  .00003571  00000+0  17571-3 0  9996',
        tle2: '2 61049  52.9768 234.2323 0010220 336.8319  23.2213 15.20539350 52593',
        launched: '2024-09-12',
        status: 'active'
    },
    {
        name: 'BlueBird 5',
        noradId: '61046',
        tle1: '1 61046U 24163B   25236.97126743  .00002287  00000+0  11793-3 0  9992',
        tle2: '2 61046  52.9710 231.7491 0010041 315.3053  44.7131 15.20528034 52687',
        launched: '2024-09-12',
        status: 'active'
    }
];

// Initialize constellation data
CONSTELLATION_CONFIG.ast.satellites = AST_SATELLITES;
CONSTELLATION_CONFIG.kuiper.satellites = KUIPER_SATELLITES;

// Function to get current constellation
function getCurrentConstellation() {
    return 'ast';
}

// Function to get satellites for current constellation
function getCurrentSatellites() {
    const constellation = getCurrentConstellation();
    return CONSTELLATION_CONFIG[constellation].satellites;
}

// Function to get constellation config
function getConstellationConfig(constellation = null) {
    if (!constellation) {
        constellation = getCurrentConstellation();
    }
    return CONSTELLATION_CONFIG[constellation];
}

// Function to update satellite TLE data from CelesTrak API
async function updateSatelliteTLE() {
    try {
        // Check if we have valid cached data
        const now = Date.now();
        if (TLE_CACHE.data && TLE_CACHE.timestamp && 
            (now - TLE_CACHE.timestamp < TLE_CACHE.expirationTime)) {
            console.log('Using cached TLE data (updated ' + 
                new Date(TLE_CACHE.timestamp).toLocaleTimeString() + ')');
            
            // Update constellation with cached data
            CONSTELLATION_CONFIG.ast.satellites = TLE_CACHE.data;
            return true;
        }
        
        console.log('Fetching fresh TLE data from CelesTrak API...');
        
        // Create an AbortController for timeout handling
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
        
        try {
            // Get BlueWalker 3 TLE data
            const bluewalkerResponse = await fetch(
                `${TLE_API.bySatelliteId}53807${TLE_API.format}`,
                { signal: controller.signal }
            );
            
            if (!bluewalkerResponse.ok) {
                throw new Error(`Failed to fetch BlueWalker 3 TLE data: ${bluewalkerResponse.status}`);
            }
            const bluewalkerData = await bluewalkerResponse.text();
            
            // Get BlueBird satellites TLE data
            const bluebirdResponse = await fetch(
                `${TLE_API.byName}SPACEMOBILE${TLE_API.format}`,
                { signal: controller.signal }
            );
            
            if (!bluebirdResponse.ok) {
                throw new Error(`Failed to fetch BlueBird TLE data: ${bluebirdResponse.status}`);
            }
            const bluebirdData = await bluebirdResponse.text();
            
            // Clear the timeout since requests completed successfully
            clearTimeout(timeoutId);
            
            // Parse TLE data
            const updatedSatellites = parseTLEData(bluewalkerData, bluebirdData);
            
            // Update constellation data and cache
            if (updatedSatellites.length > 0) {
                CONSTELLATION_CONFIG.ast.satellites = updatedSatellites;
                
                // Update cache
                TLE_CACHE.data = updatedSatellites;
                TLE_CACHE.timestamp = now;
                
                // Store in localStorage if available (for browser persistence)
                try {
                    if (typeof localStorage !== 'undefined') {
                        localStorage.setItem('tle_cache_data', JSON.stringify(updatedSatellites));
                        localStorage.setItem('tle_cache_timestamp', now.toString());
                    }
                } catch (e) {
                    console.warn('Could not save TLE data to localStorage:', e);
                }
                
                console.log(`TLE data updated successfully for ${updatedSatellites.length} satellites`);
                return true;
            } else {
                console.warn('No satellites found in TLE data');
                return false;
            }
        } catch (fetchError) {
            // Clear the timeout to prevent memory leaks
            clearTimeout(timeoutId);
            throw fetchError; // Re-throw to be caught by outer try-catch
        }
    } catch (error) {
        console.error('Error updating TLE data:', error);
        
        // Try to load from localStorage if available
        try {
            if (typeof localStorage !== 'undefined') {
                const cachedData = localStorage.getItem('tle_cache_data');
                const cachedTimestamp = localStorage.getItem('tle_cache_timestamp');
                
                if (cachedData && cachedTimestamp) {
                    const parsedData = JSON.parse(cachedData);
                    console.log('Using TLE data from localStorage cache');
                    CONSTELLATION_CONFIG.ast.satellites = parsedData;
                    return true;
                }
            }
        } catch (e) {
            console.warn('Could not load TLE data from localStorage:', e);
        }
        
        // Fall back to static data if API fails and no cache is available
        console.log('Using static TLE data as fallback');
        return false;
    }
}

// Helper function to parse TLE data from API response
function parseTLEData(bluewalkerData, bluebirdData) {
    const satellites = [];
    
    // Process all TLE data
    const allTLEData = bluewalkerData + '\n' + bluebirdData;
    
    // Split the TLE data into lines
    const lines = allTLEData.split('\n').filter(line => line.trim() !== '');
    
    // Process TLE data in groups of 3 lines (name, line1, line2)
    for (let i = 0; i < lines.length; i += 3) {
        if (i + 2 < lines.length) {
            const name = lines[i].trim();
            const tle1 = lines[i + 1].trim();
            const tle2 = lines[i + 2].trim();
            
            // Extract NORAD ID from TLE line 1
            const noradIdMatch = tle1.match(/^1 (\d+)U/);
            const noradId = noradIdMatch ? noradIdMatch[1] : '';
            
            // Skip debris objects
            if (name.includes('DEB')) {
                continue;
            }
            
            // Map API satellite names to our display names
            let displayName = name;
            if (name === 'BLUEWALKER-3') {
                displayName = 'BlueWalker 3';
            } else if (name === 'SPACEMOBILE-001') {
                displayName = 'BlueBird 1';
            } else if (name === 'SPACEMOBILE-002') {
                displayName = 'BlueBird 2';
            } else if (name === 'SPACEMOBILE-003') {
                displayName = 'BlueBird 3';
            } else if (name === 'SPACEMOBILE-004') {
                displayName = 'BlueBird 4';
            } else if (name === 'SPACEMOBILE-005') {
                displayName = 'BlueBird 5';
            }
            
            // Create satellite object
            satellites.push({
                name: displayName,
                noradId,
                tle1,
                tle2,
                launched: noradId === '53807' ? '2022-09-10' : '2024-09-12',
                status: 'active'
            });
        }
    }
    
    return satellites;
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        CONSTELLATION_CONFIG,
        getCurrentConstellation,
        getCurrentSatellites,
        getConstellationConfig,
        updateSatelliteTLE
    };
}