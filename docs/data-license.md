# Who owns the map data

The [MIT License](../LICENSE) covers the code. It does not cover the map in [`src/home/ground.json`](../src/home/ground.json), which comes from others and keeps their terms. The file is a simplified copy, taken from the [rental search demo](https://github.com/stapletl/tokyo-rental-search) by [`scripts/ground.mts`](../scripts/ground.mts). None of these sources had a part in making it or endorses it.

| Source | Parts of the file | Terms |
| --- | --- | --- |
| Rail lines and Ikebukuro Station: [station_database](https://github.com/Seo-4d696b75/station_database) by Seo-4d696b75 | `rail`, `near.rail`, `station` | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), see below |
| Roads and rivers: [road](https://github.com/gsi-cyberjapan/experimental_rdcl) and [river](https://github.com/gsi-cyberjapan/experimental_rvrcl) vector tiles by the Geospatial Information Authority of Japan (国土地理院), by way of [hfu/rdcl-vt](https://github.com/hfu/rdcl-vt) and [hfu/rvrcl-vt](https://github.com/hfu/rvrcl-vt) | `rivers`, `near.roads`, `near.rivers`, `near.streets` | [GSI's terms of use](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html): name the source, and say that it was processed |
| The sea: drawn from the city and ward boundaries in [National Land Numerical Information, administrative areas](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-v2_4.html) by the Ministry of Land, Infrastructure, Transport and Tourism (国土交通省), by way of [JapanCityGeoJson](https://github.com/niiyz/JapanCityGeoJson) | `sea` | [MLIT's terms of use](https://nlftp.mlit.go.jp/ksj/other/agreement_01.html): name the source, and say that it was processed. JapanCityGeoJson states no license of its own |

The map on the page carries the same short credit as the demo's: GSI Japan, MLIT, station_database.

## The station data

Its source says two things: CC BY-SA 4.0 in the [license file](https://github.com/Seo-4d696b75/station_database/blob/main/LICENSE.md), and CC BY 4.0 in the README. Like the demo, this project keeps to the stricter one. So the parts in that row are shared under CC BY-SA 4.0 too: if you share a changed version, credit Seo-4d696b75 and keep the same license.

What was changed: only the lines around Tokyo were kept, and they were simplified.

## The homes

The homes on the map (`homes`) are made up. The demo generated them near real stations and streets, with prices based on leasing figures from [REINS](https://www.reins.or.jp/library/). Its own [data license](https://github.com/stapletl/tokyo-rental-search/blob/main/docs/data-license.md) has the details.
