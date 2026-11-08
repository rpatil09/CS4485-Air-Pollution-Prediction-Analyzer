"""PM2.5 to AQI using the EPA breakpoints in effect since May 2024 (Good is 0-9.0 ug/m3)."""
import math

# (conc_low, conc_high, aqi_low, aqi_high, category)
_BREAKPOINTS = [
    (0.0, 9.0, 0, 50, "Good"),
    (9.1, 35.4, 51, 100, "Moderate"),
    (35.5, 55.4, 101, 150, "Unhealthy for Sensitive Groups"),
    (55.5, 125.4, 151, 200, "Unhealthy"),
    (125.5, 225.4, 201, 300, "Very Unhealthy"),
    (225.5, 325.4, 301, 500, "Hazardous"),
]


def pm25_to_aqi(conc: float) -> tuple[int, str]:
    c = math.floor(max(conc, 0.0) * 10) / 10          # EPA truncates to 0.1
    for lo, hi, a_lo, a_hi, name in _BREAKPOINTS:
        if c <= hi:
            c = max(c, lo)
            return round((a_hi - a_lo) / (hi - lo) * (c - lo) + a_lo), name
    return 500, "Hazardous"
