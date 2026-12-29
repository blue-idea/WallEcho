package config

const MaxBytes = 64 << 20
const ResumeOverlapBytes = 4096
const MaxPixels = 64000000
const Quality = 96

const Version = "v1"

const MaxSourceKeyBytes = 512

// 在线图库分页查询默认值与允许的最大页码。
const SourceSearchPageSize = 15
const SourceSearchMaxPage = 100

// 图库本地目录扫描的最大层级（1 表示仅根目录，2 表示根目录及直接子目录）。
const LocalDirMaxDepth = 2

var BingSizes = [][2]int{{3840, 2160}, {1920, 1200}, {1920, 1080}, {1366, 768}, {1280, 720}}
var UnsplashWidths = []int{3840, 2560, 1920, 1280}

const PixabayLarge = 1280
const PixabayFullHD = 1920

var ResolutionTiers = []struct {
	Pixels int
	Label  string
}{{640, "SD"}, {1280, "HD"}, {1920, "1K"}, {2560, "2K"}, {3840, "4K"}, {5120, "5K"}, {6144, "6K"}, {7680, "8K"}}

func SourceVariable(source string) string {
	switch source {
	case "unsplash":
		return sourceVariablePrefix + "UNSPLASH_ACCESS_KEY"
	case "pixabay":
		return sourceVariablePrefix + "PIXABAY_API_KEY"
	}
	return ""
}

// 限制单张屏幕预览的内存及留存时间。
const PreviewCacheBytes = 32 << 20
const PreviewCacheSeconds = 45

// 图库按需缩略图尺寸、质量、并发上限及路由前缀。
const (
	ThumbMaxWidth    = 560
	ThumbMaxHeight   = 400
	ThumbQuality     = 82
	ThumbMaxWorkers  = 4
	ThumbRoutePrefix = "/__thumb/"
)

const AppName = "Wallpaper"

// 应用默认与最小窗口尺寸（Wails 逻辑像素）。
const (
	WindowDefaultWidth  = 1060
	WindowDefaultHeight = 1116
	WindowMinWidth      = 880
	WindowMinHeight     = 640
)

// 等待系统完成一轮显示器插拔和分辨率变化。
const ScreenChangeDelayMillis = 500

// Bing 每日图与中国区历史索引共用现有本地分页。
const BingFeedLimit = 180
const BingDailyURL = "https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=8&mkt=zh-CN"
const BingHistoryURL = "https://bing.npanuhin.me/CN/zh.json"
const BingHistoryCache = "bing-zh-CN.json"
const BingHistoryTimeoutSeconds = 5
const BingHistoryCacheHours = 24
const GalleryQueryTimeoutSeconds = 15
const GalleryResponseLimit = 4 << 20
