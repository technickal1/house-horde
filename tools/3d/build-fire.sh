#!/usr/bin/env bash
# Fire Truck Crew's models: the same road as build-street.sh, from fire.js to fire-truck-crew/models.js. Its houses are 3.7 apart, so the corners are cut a little larger.
cd "$(dirname "$0")"; SET=fire OUT=../../fire-truck-crew/models.js CORNERS=${CORNERS:-.045 one big=.13} exec ./build-street.sh
