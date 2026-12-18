---
category_name: "Tools"
title: "ONE Simulator: Getting Started with Opportunistic and Delay-Tolerant Network Simulation"
description: "Install, run and configure the ONE simulator, compare DTN routing protocols and read the reports, with project ideas."
tags: [ONE Simulator, DTN, Opportunistic Networks, WSN, Simulation]
---

The **Opportunistic Network Environment (ONE)** simulator is a Java tool for studying **delay-tolerant networks (DTNs)** and opportunistic networks. In these networks nodes such as phones, vehicles or sensors are connected only now and then, so messages are stored and carried until a contact appears. ONE simulates node movement, contacts, routing and message delivery, and writes detailed reports. It is widely used in research papers on DTN routing.

**Source code:** [github.com/akeranen/the-one](https://github.com/akeranen/the-one)

## What you can study with ONE

- Compare DTN routing protocols: **Epidemic, Spray and Wait, PRoPHET, MaxProp, First Contact, Direct Delivery**.
- See the effect of buffer size, message TTL, node density, transmit range and speed on delivery.
- Simulate realistic movement, such as people walking and cars driving on a real city map (a Helsinki map ships with the simulator), or random movement.
- Design and test **your own routing protocol**, which is a strong MTech or PhD topic.

## 1. Install and compile

You need a Java JDK. Download or clone the repository, then compile from the project folder:

```
git clone https://github.com/akeranen/the-one.git
cd the-one
./compile.sh          # on Windows: compile.bat
```

## 2. Run it

```
./one.sh                      # GUI mode with default_settings.txt
./one.sh my_scenario.txt      # GUI mode with your settings
./one.sh -b 1 my_scenario.txt # batch mode (no GUI), 1 run
./one.sh -b 5 my_scenario.txt # batch mode, 5 runs (for run-index arrays)
```

On Windows use `one.bat` instead of `./one.sh`.

**How settings work:** `default_settings.txt` is always read first if it exists. Any files you pass on the command line are read after it, in order, and later values override earlier ones. So keep common settings in `default_settings.txt` and put each experiment in its own small file.

Use the **GUI** to understand and debug a scenario visually. Use **batch mode** to run experiments and collect results for your paper.

## 3. A minimal scenario file

Save this as `my_scenario.txt`. It overrides only what we want to change.

```
Scenario.name = epidemic_test
Scenario.endTime = 43200          # simulated seconds (12 hours)
Scenario.updateInterval = 0.1

# Which routing protocol all hosts use
Group.router = EpidemicRouter
Group.bufferSize = 5M
Group.msgTtl = 300                # minutes

# Number of nodes in the group
Group.nrofHosts = 40

# Reports to generate
Report.nrofReports = 1
Report.reportDir = reports/
Report.report1 = MessageStatsReport
```

To compare protocols, change `Group.router` to `SprayAndWaitRouter`, `ProphetRouter`, `MaxPropRouter`, `FirstContactRouter` or `DirectDeliveryRouter`, and change `Scenario.name` so each run gets its own report file.

> The exact setting names follow the `default_settings.txt` that comes with ONE. Open it and read through it. It's the best documentation of what you can change: interfaces and range, node groups, movement models, map files and message generators.

## 4. Running many experiments automatically (run indexes)

ONE can sweep parameters for you. Put values in square brackets separated by semicolons, and run in batch mode with the number of runs:

```
Scenario.name = prophet_nodes_%%Group.nrofHosts%%
Group.router = ProphetRouter
Group.nrofHosts = [20; 40; 60; 80; 100]
MovementModel.rngSeed = [1; 2; 3; 4; 5]
```

Run with `./one.sh -b 5 my_scenario.txt`. Run *N* uses the value at position *N* of each array. If you combine arrays of different lengths, choose lengths with no common factor (for example 3 and 5) to cover every combination.

## 5. Reading the results

Reports are written to `Report.reportDir`, named `ReportClassName_ScenarioName.txt`. **MessageStatsReport** is the one used most in papers. It gives values like:

| Metric | Meaning |
|---|---|
| `delivery_prob` | Fraction of created messages that were delivered |
| `overhead_ratio` | (Relayed − delivered) / delivered. Lower is more efficient |
| `latency_avg` | Average time from creation to delivery |
| `hopcount_avg` | Average number of hops for delivered messages |
| `buffertime_avg` | Average time messages stayed in buffers |

A typical research graph plots **delivery probability vs number of nodes** (or buffer size, or TTL), with one line per routing protocol. Collect the report values into a CSV with a short Python script and plot them with matplotlib.

## Project and research ideas

1. **Protocol comparison:** Epidemic vs Spray and Wait vs PRoPHET under varying buffer sizes and TTLs. A solid UG project.
2. **Energy-aware DTN routing:** add a battery or energy model and prefer high-energy relays. This links well with IoT energy-harvesting research.
3. **DTN for rural connectivity:** model buses or vehicles as data mules carrying data between villages without internet.
4. **Disaster-area communication:** phones of rescue workers as an opportunistic network.
5. **Smart agriculture:** sensor nodes in fields with a mobile collector (a drone or tractor) visiting periodically.
6. **Your own router:** extend `ActiveRouter` in the `routing` package. Study `EpidemicRouter.java` first, because it is short and easy to follow.

*Working on a DTN or WSN project and stuck with ONE? [Email me](mailto:rakshithn@pesce.ac.in).*
