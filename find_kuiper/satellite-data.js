// Satellite constellation configurations
const CONSTELLATION_CONFIG = {
    ast: {
        name: 'AST SpaceMobile',
        color: '#00ff00',
        orbitColor: '#00ff00',
        groundTrackColor: '#ffff00',
        coverageColor: 'rgba(255, 0, 0, 0.2)',
        satellites: []
    },
    kuiper: {
        name: 'Amazon Kuiper Satellite',
        color: '#00ffff',
        orbitColor: '#00ffff',
        groundTrackColor: '#ff00ff',
        coverageColor: 'rgba(0, 255, 255, 0.2)',
        satellites: []
    }
};

// Sample TLE data for AST SpaceMobile satellites
// In production, this would be fetched from an API
const AST_SATELLITES = [
    {
        name: 'BlueWalker 3',
        noradId: '53651',
        tle1: '1 53651U 22111AL  24001.50000000  .00000500  00000-0  10000-3 0  9990',
        tle2: '2 53651  53.2000 180.0000 0001000  90.0000 270.0000 15.00000000 10000',
        launched: '2022-09-10',
        status: 'active'
    },
    {
        name: 'AST-TEST-1',
        noradId: '99901',
        tle1: '1 99901U 24001A   24001.50000000  .00000300  00000-0  10000-3 0  9991',
        tle2: '2 99901  53.0000  90.0000 0001500  85.0000 275.0000 14.90000000 20000',
        launched: '2024-01-01',
        status: 'active'
    },
    {
        name: 'AST-TEST-2',
        noradId: '99902',
        tle1: '1 99902U 24001B   24001.50000000  .00000300  00000-0  10000-3 0  9992',
        tle2: '2 99902  53.0000 120.0000 0001500  85.0000 275.0000 14.90000000 20001',
        launched: '2024-01-01',
        status: 'active'
    },
    {
        name: 'AST-TEST-3',
        noradId: '99903',
        tle1: '1 99903U 24001C   24001.50000000  .00000300  00000-0  10000-3 0  9993',
        tle2: '2 99903  53.0000 150.0000 0001500  85.0000 275.0000 14.90000000 20002',
        launched: '2024-01-01',
        status: 'active'
    },
    {
        name: 'AST-TEST-4',
        noradId: '99904',
        tle1: '1 99904U 24001D   24001.50000000  .00000300  00000-0  10000-3 0  9994',
        tle2: '2 99904  53.0000 210.0000 0001500  85.0000 275.0000 14.90000000 20003',
        launched: '2024-01-01',
        status: 'active'
    },
    {
        name: 'AST-TEST-5',
        noradId: '99905',
        tle1: '1 99905U 24001E   24001.50000000  .00000300  00000-0  10000-3 0  9995',
        tle2: '2 99905  53.0000 240.0000 0001500  85.0000 275.0000 14.90000000 20004',
        launched: '2024-01-01',
        status: 'active'
    }
];

// Sample Kuiper satellites (placeholder data)
const KUIPER_SATELLITES = [
    {
        name: 'KUIPER-00001',
        noradId: '99801',
        tle1: '1 99801U 24001KA  24001.50000000  .00000400  00000-0  10000-3 0  9991',
        tle2: '2 99801  51.6000  45.0000 0001200  88.0000 272.0000 15.10000000 15000',
        launched: '2024-02-01',
        status: 'testing'
    },
    {
        name: 'KUIPER-00002',
        noradId: '99802',
        tle1: '1 99802U 24001KB  24001.50000000  .00000400  00000-0  10000-3 0  9992',
        tle2: '2 99802  51.6000 135.0000 0001200  88.0000 272.0000 15.10000000 15001',
        launched: '2024-02-01',
        status: 'testing'
    },
    {
        name: 'KUIPER-00003',
        noradId: '99803',
        tle1: '1 99803U 24001KC  24001.50000000  .00000400  00000-0  10000-3 0  9993',
        tle2: '2 99803  51.6000 225.0000 0001200  88.0000 272.0000 15.10000000 15002',
        launched: '2024-02-01',
        status: 'active'
    },
    {
        name: 'KUIPER-00004',
        noradId: '99804',
        tle1: '1 99804U 24001KD  24001.50000000  .00000400  00000-0  10000-3 0  9994',
        tle2: '2 99804  51.6000 315.0000 0001200  88.0000 272.0000 15.10000000 15003',
        launched: '2024-02-01',
        status: 'active'
    },
    {
        name: 'KUIPER-00005',
        noradId: '99805',
        tle1: '1 99805U 24001KE  24001.50000000  .00000400  00000-0  10000-3 0  9995',
        tle2: '2 99805  51.6000  90.0000 0001200  88.0000 272.0000 15.10000000 15004',
        launched: '2024-02-15',
        status: 'active'
    }
];

// Initialize constellation data
CONSTELLATION_CONFIG.ast.satellites = AST_SATELLITES;
CONSTELLATION_CONFIG.kuiper.satellites = KUIPER_SATELLITES;

// Function to get current constellation
function getCurrentConstellation() {
    return 'kuiper';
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

// Function to update satellite TLE data from Celestrak API
async function updateSatelliteTLE() {
    try {
        // Fetch Kuiper satellites TLE data from Celestrak
        const response = await fetch('https://celestrak.org/NORAD/elements/gp.php?GROUP=kuiper&FORMAT=json');
        
        if (!response.ok) {
            throw new Error(`Failed to fetch TLE data: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (!data || !Array.isArray(data) || data.length === 0) {
            console.warn('No Kuiper satellite data received from API');
            return false;
        }
        
        // Process the TLE data and update the KUIPER_SATELLITES array
        const updatedSatellites = data.map((sat, index) => {
            // Extract TLE lines from the JSON response
            const tle1 = sat.TLE_LINE1;
            const tle2 = sat.TLE_LINE2;
            const name = sat.OBJECT_NAME;
            const noradId = sat.NORAD_CAT_ID.toString();
            
            return {
                name: name || `KUIPER-${noradId}`,
                noradId: noradId,
                tle1: tle1,
                tle2: tle2,
                launched: '2025-04-28', // Default launch date for production satellites
                status: 'active'
            };
        });
        
        // Update the global KUIPER_SATELLITES array if we got data
        if (updatedSatellites.length > 0) {
            CONSTELLATION_CONFIG.kuiper.satellites = updatedSatellites;
            console.log(`TLE data updated with ${updatedSatellites.length} Kuiper satellites`);
            return true;
        } else {
            // Fallback to static data if no satellites were found
            console.warn('No Kuiper satellites found, using static data');
            return false;
        }
    } catch (error) {
        console.error('Error updating TLE data:', error);
        console.log('Using static data as fallback');
        return false;
    }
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