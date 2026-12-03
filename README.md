
# 2D Navigator Mind-map

## Problem
> Static campus maps can be annoying to navigate especially for new students or ones that do not spend much time at the campus.

## Solution
> A landmark-based 2D navigator that sits right on top of the readily available campus maps (CUE maps in this case).

## Scope
### Included:
> One building
> Few landmarks
> Quantitative Eval. Metrics
### Not-Included as of now:
> Any real-time tracking
> Multibuilding routing
> Mobile deployment
> 3D visuals

## System arch. (be using html/css/javascript for this)
> 2D static map
> Nodes with coordinates
> Edges connecting the landmarks
> Weighted distances
> Dijkstra or A* alg.
>  dropdowns n such for some UI featres

## Data Struc.
### Landmarks:
> id/name/coordinates
### Edges:
> to/from/dist.

## Evaluation
> correctness of shortest path
> No. of available paths
> errors in routes
> no. of landmarks on a route
> time taken to generate the route

## Plan of action:
> Load map + show landmarks
> apply the graph structure
> apply the routing
> apply the evaluation metrics
> fix up the UI

## Credits
Floor plans © Concordia University of Edmonton, used for educational purposes.