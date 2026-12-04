import Foundation
import AVFoundation
import Speech
import CoreMedia

@main
struct SingingTranscriber {
    static func main() async {
        guard CommandLine.arguments.count >= 2 else {
            fputs("usage: transcribe-singing.swift <audio-file>\n", stderr)
            exit(2)
        }

        do {
            let requestedLocale = Locale(identifier: "zh-CN")
            guard let locale = await DictationTranscriber.supportedLocale(equivalentTo: requestedLocale) else {
                let available = await DictationTranscriber.supportedLocales.map(\.identifier).sorted().joined(separator: ",")
                throw NSError(domain: "Transcriber", code: 1, userInfo: [NSLocalizedDescriptionKey: "Chinese transcription is unsupported; locales=\(available)"])
            }

            let transcriber = DictationTranscriber(locale: locale, preset: .timeIndexedLongDictation)
            let modules: [any SpeechModule] = [transcriber]
            let status = await AssetInventory.status(forModules: modules)
            fputs("model status: \(status)\n", stderr)

            if status != .installed {
                if let request = try await AssetInventory.assetInstallationRequest(supporting: modules) {
                    fputs("downloading speech model…\n", stderr)
                    try await request.downloadAndInstall()
                }
            }

            let lyrics = [
                "慢慢的走散", "慢慢把孤独看穿", "谁不是坚强着", "被思念填满辗转",
                "反侧的不甘", "寒冷时的轻颤", "心疼你是否会有人陪伴",
                "渐渐的习惯", "渐渐会主动承担", "藏起莫名回忆时那片刻的慌乱",
                "渐渐的风干", "渐渐会主动调侃", "贪恋莫名回忆时那片刻的慌乱",
                "醒来后的许多年", "终于领悟了你的答案", "不知能否换来一句好久不见",
                "会倒流像星星会说话", "幻想你终会抵达", "相信你终会抵达",
                "掌心捧雪塞夜里待它融化", "飞蛾扑火将余生抵作代价",
                "漫长的跋涉磨平伤疤", "漫长的跋涉崩裂伤疤", "还记得吗", "不愿放",
                "夏天的海上一切都回来吧", "冬夜漫长我们还会相遇吗",
                "我守在原地轻声回答", "你听到了吗"
            ]
            let context = AnalysisContext()
            context.contextualStrings[.general] = lyrics

            let audioURL = URL(fileURLWithPath: CommandLine.arguments[1])
            let audioFile = try AVAudioFile(forReading: audioURL)
            let analyzer = SpeechAnalyzer(modules: modules)
            try await analyzer.setContext(context)

            let resultTask = Task {
                for try await result in transcriber.results {
                    guard result.isFinal else { continue }
                    let start = CMTimeGetSeconds(result.range.start)
                    let duration = CMTimeGetSeconds(result.range.duration)
                    let text = String(result.text.characters)
                    print(String(format: "%.3f\t%.3f\t%@", start, start + duration, text))
                }
            }

            try await analyzer.start(inputAudioFile: audioFile, finishAfterFile: true)
            try await resultTask.value
            await SpeechModels.endRetention()
        } catch {
            fputs("transcription failed: \(error)\n", stderr)
            exit(1)
        }
    }
}
