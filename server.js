const express = require('express');
const cors = require('cors');
const seedrandom = require('seedrandom');

const app = express();
app.use(cors());

const LIFE_FACTORS = [
    { name: 'Genetic Inheritance', min: 9.333, max: 10.777 },
    { name: 'Constitutional Vitality', min: 8.111, max: 9.111 },
    { name: 'Mental Patterns', min: 6.111, max: 7.111 },
    { name: 'Intellectual Capacity', min: 6.333, max: 6.999 },
    { name: 'Emotional Foundation', min: 7.111, max: 7.999 },
    { name: 'Spiritual Lineage', min: 5.011, max: 6.011 },
    { name: 'Soul Connections', min: 5.111, max: 6.222 }
];

function generateDataForDay(day) {
    const rng = seedrandom(day.toString());
    const isMotherDominant = (day % 2 !== 0);

    // 1. Calculate base values and capacities
    const minSum = LIFE_FACTORS.reduce((sum, factor) => sum + factor.min * 2, 0);
    const targetRemaining = 100 - minSum; // This is ~5.758

    // 2. Assign initial random weights [0, 1] respecting dominance
    let rawWeights = [];
    LIFE_FACTORS.forEach((factor, index) => {
        let r1 = rng();
        let r2 = rng();
        
        // Ensure a minimum difference for visibility
        const minDiff = 0.05; 
        let high = Math.max(r1, r2);
        let low = Math.min(r1, r2);
        
        if (high - low < minDiff) {
            high = Math.min(1, high + minDiff);
        }

        if (isMotherDominant) {
            rawWeights.push({ m: high, f: low });
        } else {
            rawWeights.push({ m: low, f: high });
        }
    });

    // 3. Calculate current sum with raw weights
    const getSum = (weights) => {
        return LIFE_FACTORS.reduce((sum, factor, i) => {
            const cap = factor.max - factor.min;
            return sum + (weights[i].m * cap) + (weights[i].f * cap);
        }, 0);
    };

    let currentRemaining = getSum(rawWeights);

    // 4. Scale weights to hit exactly 100 total
    const scale = targetRemaining / currentRemaining;
    
    // We need to be careful if scale > 1, as weights might exceed 1.
    // Given our ranges, targetRemaining is ~5.758 and average currentRemaining is ~7.109.
    // So scale is likely < 1. If it's > 1, we clamp and redistribute.
    
    let finalWeights = rawWeights.map(w => ({
        m: w.m * scale,
        f: w.f * scale
    }));

    // Clamp and check constraints (safety measure)
    let finalFactors = LIFE_FACTORS.map((factor, i) => {
        const cap = factor.max - factor.min;
        let m = factor.min + Math.min(cap, finalWeights[i].m * cap);
        let f = factor.min + Math.min(cap, finalWeights[i].f * cap);
        
        // Final sanity check for dominance
        if (isMotherDominant && m <= f) {
            // This shouldn't happen with scale > 0 and high > low, but for precision:
            m = Math.min(factor.max, f + 0.001);
        } else if (!isMotherDominant && f <= m) {
            f = Math.min(factor.max, m + 0.001);
        }

        return {
            name: factor.name,
            mother: parseFloat(m.toFixed(3)),
            father: parseFloat(f.toFixed(3)),
            total: parseFloat((m + f).toFixed(3)),
            min: factor.min,
            max: factor.max
        };
    });

    // 5. Final adjustment for floating point rounding to ensure sum is exactly 100.000
    let totalSum = finalFactors.reduce((s, f) => s + f.mother + f.father, 0);
    let diff = 100 - totalSum;
    
    if (Math.abs(diff) > 0.0001) {
        // Adjust the first factor's values slightly to fix rounding
        // Mother or Father depending on dominance
        if (isMotherDominant) {
            finalFactors[0].mother = parseFloat((finalFactors[0].mother + diff).toFixed(3));
        } else {
            finalFactors[0].father = parseFloat((finalFactors[0].father + diff).toFixed(3));
        }
        finalFactors[0].total = parseFloat((finalFactors[0].mother + finalFactors[0].father).toFixed(3));
    }

    return finalFactors;
}

app.get('/api/parental-legacy', (req, res) => {
    const day = parseInt(req.query.day) || new Date().getDate();
    if (day < 1 || day > 31) {
        return res.status(400).json({ error: 'Invalid day' });
    }
    const data = generateDataForDay(day);
    res.json({
        day,
        isMotherDominant: day % 2 !== 0,
        factors: data,
        overallTotal: 100.000
    });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
