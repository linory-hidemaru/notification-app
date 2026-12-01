variable "aws_region" {
  description = "AWSリージョン"
  type        = string
  default     = "ap-northeast-1"
}

variable "project_name" {
  description = "リソース名のプレフィックス"
  type        = string
  default     = "notification-app"
}

variable "require_origin_secret" {
  description = "trueの場合、CloudFrontを経由しないAPIへの直接アクセスを拒否する（falseは切り替え作業時のみ使用）"
  type        = bool
  default     = true
}

variable "basic_auth_username" {
  description = "Web UIのBasic認証ユーザー名"
  type        = string
  sensitive   = true
}

variable "basic_auth_password" {
  description = "Web UIのBasic認証パスワード"
  type        = string
  sensitive   = true
}
