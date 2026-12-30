// History Lane home-screen widget: today's story, small and medium.
// It reads topics.json (written by `npm run sync`) and picks the day's topic with the same rule the app uses:
// days since 1 January 2026, wrapped around the list. Nothing is fetched from the network.
// Needs iOS 17 or later. See README.md in this folder for how to add it in Xcode.

import SwiftUI
import WidgetKit

struct Topic: Decodable {
    let id: String
    let title: String
    let fact: String
}

enum Library {
    static let topics: [Topic] = {
        guard let url = Bundle.main.url(forResource: "topics", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let list = try? JSONDecoder().decode([Topic].self, from: data)
        else { return [] }
        return list
    }()

    static func topic(on date: Date) -> Topic? {
        guard !topics.isEmpty else { return nil }
        let calendar = Calendar.current
        var first = DateComponents()
        first.year = 2026
        first.month = 1
        first.day = 1
        guard let start = calendar.date(from: first) else { return nil }
        let days = calendar.dateComponents([.day], from: calendar.startOfDay(for: start), to: calendar.startOfDay(for: date)).day ?? 0
        let count = topics.count
        return topics[((days % count) + count) % count]
    }
}

struct DayEntry: TimelineEntry {
    let date: Date
    let topic: Topic?
}

struct DayProvider: TimelineProvider {
    func placeholder(in context: Context) -> DayEntry {
        DayEntry(date: Date(), topic: Library.topic(on: Date()))
    }

    func getSnapshot(in context: Context, completion: @escaping (DayEntry) -> Void) {
        completion(DayEntry(date: Date(), topic: Library.topic(on: Date())))
    }

    // One entry for each of the next seven days, each starting at midnight, so the widget changes with the date.
    func getTimeline(in context: Context, completion: @escaping (Timeline<DayEntry>) -> Void) {
        let calendar = Calendar.current
        let today = calendar.startOfDay(for: Date())
        var entries: [DayEntry] = []
        for offset in 0..<7 {
            if let day = calendar.date(byAdding: .day, value: offset, to: today) {
                entries.append(DayEntry(date: day, topic: Library.topic(on: day)))
            }
        }
        completion(Timeline(entries: entries, policy: .atEnd))
    }
}

private let oxblood = Color(red: 90.0 / 255.0, green: 20.0 / 255.0, blue: 20.0 / 255.0)
private let cream = Color(red: 243.0 / 255.0, green: 238.0 / 255.0, blue: 230.0 / 255.0)

struct DayView: View {
    @Environment(\.widgetFamily) private var family
    let entry: DayEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Today on History Lane")
                .font(.system(size: 12, weight: .medium, design: .serif))
                .foregroundStyle(cream.opacity(0.75))
                .lineLimit(1)
                .minimumScaleFactor(0.8)
            Text(entry.topic?.fact ?? "A new story every day")
                .font(.system(size: family == .systemSmall ? 18 : 22, weight: .semibold, design: .serif))
                .foregroundStyle(cream)
                .lineLimit(family == .systemSmall ? 4 : 3)
                .minimumScaleFactor(0.7)
            Spacer(minLength: 0)
            if family != .systemSmall, let topic = entry.topic {
                Text(topic.title)
                    .font(.system(size: 14, design: .serif))
                    .foregroundStyle(cream.opacity(0.75))
                    .lineLimit(1)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetURL(URL(string: "historylane://today"))
        .containerBackground(oxblood, for: .widget)
    }
}

@main
struct HistoryLaneWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "HistoryLaneToday", provider: DayProvider()) { entry in
            DayView(entry: entry)
        }
        .configurationDisplayName("Today's story")
        .description("A new true story every day.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
