# Mapping land use and land cover in Kathmandu Valley, Nepal

**Pragati Dhakal** 



How much of Kathmandu Valley is covered by vegetation, built-up land, barren land or water? These scripts classify Landsat imagery for three winter periods and estimate the area of each class in square kilometres. Each script produces one 30 m map.

This repository covers land use and land cover (LULC) classification only. It does not estimate land surface temperature or urban heat island intensity.

## Choose a period

Each script runs independently. The dates below include the first and last days eligible for the composite. Earth Engine excludes the end date passed to [filterDate](https://developers.google.com/earth-engine/apidocs/ee-imagecollection-filterdate).

|Script|Eligible dates|Sensor|
|-|-|-|
|[2001](scripts/lulc_2001.js)|1 Jan – 9 Feb 2001|Landsat 5 TM|
|[2008–2009](scripts/lulc_2008_2009.js)|1 Dec 2008 – 31 Jan 2009|Landsat 5 TM|
|[2018–2019](scripts/lulc_2018_2019.js)|25 Dec 2018 – 14 Feb 2019|Landsat 8 OLI|

The imagery comes from the USGS Landsat Collection 2 Tier 1 top-of-atmosphere collections for [Landsat 5](https://developers.google.com/earth-engine/datasets/catalog/LANDSAT_LT05_C02_T1_TOA) and [Landsat 8](https://developers.google.com/earth-engine/datasets/catalog/LANDSAT_LC08_C02_T1_TOA).

## Run a classification

1. Open the [Earth Engine Code Editor](https://code.earthengine.google.com/) with an Earth Engine project. Copy one script into a new editor tab.
2. Import the study area as a FeatureCollection named `boundary`. Use the same boundary for all three periods.
3. Import four reference FeatureCollections with the exact names below. Each feature needs a numeric `class` property. Select reference samples that represent the chosen period.

|Import name|class|Land cover|Map colour|
|-|-:|-|-|
|Water|0|Water|Blue|
|Barren|1|Barren land|Grey|
|BuiltUp|2|Built-up land|Red|
|Vegetation|3|Vegetation|Green|

4. Click **Run**. Check the scene count and confirm that all four classes occur in both training and test samples. Inspect the classified layer alongside the true-colour and false-colour composites.
5. Review the confusion matrix, overall accuracy, kappa, producer’s accuracy, user’s accuracy and class areas in the **Console**. Start the GeoTIFF export from **Tasks**. The output goes to the Google Drive folder `classification` with the period and mode in its name.

The boundary and reference samples are external inputs. Without the original assets, a new run will use different samples and may produce different maps. This repository contains no measured results.

## How the classifier works

The script masks cloud, cloud shadow and snow before calculating the median for each band. It uses six optical bands and five indices to train a support vector machine with Earth Engine’s `libsvm` classifier.

|Predictor|Calculation|
|-|-|
|NDVI · vegetation|(NIR − Red) / (NIR + Red)|
|NDBI · built-up land|(SWIR1 − NIR) / (SWIR1 + NIR)|
|NDWI · water|(Green − NIR) / (Green + NIR)|
|MNDWI · modified water index|(Green − SWIR1) / (Green + SWIR1)|
|EVI · enhanced vegetation index|2.5 × (NIR − Red) / (NIR + 6 × Red − 7.5 × Blue + 1)|

NIR means near infrared. SWIR1 is the first shortwave infrared band. The script randomly assigns approximately 70% of sampled pixels to training and 30% to testing. It sums pixel areas for each predicted class inside the boundary, excluding masked pixels.

## Comparing the maps

The default setting, `legacy = false`, revises the original scripts in three ways.

* The mask now includes cloud shadow (bit 4) alongside cloud (bit 3) and snow (bit 5).
* Landsat 8 indices use its own blue, green, red, NIR and SWIR1 bands (B2–B6). Landsat 5 uses B1–B5 for these roles.
* Both sensors use blue, green, red, NIR, SWIR1 and SWIR2 as raw predictors. For Landsat 5, this replaces thermal B6 with blue B1.

Set `legacy = true` to compare the earlier mask, band selection and index calculations. This option retains the earlier Landsat 8 band mismatch for inspection. Recalculate accuracy and class areas before reporting revised results.

Nearby pixels from one polygon can appear in both subsets, which can inflate accuracy. For stronger validation, hold out entire sites. Before interpreting area differences as change, compare valid coverage across periods and check that the class definitions and reference labels are consistent.

