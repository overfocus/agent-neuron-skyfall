// Skyfall's own agent relay, compiled from its source, with the app's address changed to the stand-in's.
import Foundation

let writing = NSLock()
let relay = AgentRelay(url: URL(fileURLWithPath: CommandLine.arguments[1])) { data in
    writing.lock()
    defer { writing.unlock() }
    _ = AgentSocket.write(data, to: STDOUT_FILENO)
}
signal(SIGPIPE, SIG_IGN)
while let line = readLine() { relay.receive(line) }
relay.stopAll()
exit(0)
