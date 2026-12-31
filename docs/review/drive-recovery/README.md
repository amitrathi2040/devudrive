# Activa wrong-turn regression (#39)

From the repo root with Chrome, `playwright-core` and access to the game's CDN:

```sh
node tools/drive-recovery.cjs
node tools/drive-recovery.cjs "/path/to/Devu Drive.html"
```

The first command serves checkout HTML and map data through Playwright request interception. The second opens an existing standalone file directly. Both run Learn and Memory at 1280×800 and touch-emulated 390×844.

On the bus stop → mall preset, miss the first right, continue down the side street, stop, reverse past the junction, brake and take the right. The test sends synthetic key events through the game handlers and steps `driveTrip` at 60 Hz. Each displacement must agree with speed and elapsed time. The missed choice must remain recorded with zero credit even after rejoining. Learn must switch from off-route feedback back to directions; Memory must withhold directions.

![Chrome regression output for both builds](output.png)

This isolates the first junction with traffic off. Phone emulation uses taps for setup and the same scripted driving inputs as desktop. It does not test touch steering, actual devices, real-time rendering, traffic or the full destination recap. The steering targets depend on the current road geometry and Activa handling; inspect the drive before adjusting them.
