# WeatherKit Fixed for Loon

Based on NSRingo WeatherKit v4.0.0-beta5, with NextHour rain-chart fixes:

- Recognize ColorfulClouds description containing 降水 / precipitation as RAIN.
- Do not multiply ColorfulClouds minutely probability by 100 when it is already 0..100; clamp to 0..100.
- Omit endTime instead of encoding 0 (1970-01-01) for CONSTANT/CLEAR summary and condition in WK3.
- Fall back to RAIN when precipitation intensity > 0 but type resolves to CLEAR.

Install in Loon:

https://raw.githubusercontent.com/guoziqiang233-byte/loon-rules/main/weatherkit-fixed/iRingo.WeatherKit.Fixed.lpx

Disable other WeatherKit plugins before enabling this one. Weather and NextHour providers default to ColorfulClouds.
