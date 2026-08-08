output "api_endpoint" {
  description = "API GatewayのエンドポイントURL（フロントエンドのVITE_API_BASE_URLに設定する）"
  value       = aws_apigatewayv2_api.http_api.api_endpoint
}

output "frontend_bucket_name" {
  description = "フロントエンド静的ファイル配置用S3バケット名（デプロイ時のaws s3 sync先）"
  value       = aws_s3_bucket.frontend.bucket
}

output "cloudfront_distribution_id" {
  description = "CloudFrontディストリビューションID（デプロイ時のキャッシュ無効化に使用）"
  value       = aws_cloudfront_distribution.frontend.id
}

output "cloudfront_domain_name" {
  description = "Web UIのアクセスURL"
  value       = aws_cloudfront_distribution.frontend.domain_name
}

output "daily_notifier_function_name" {
  description = "日次バッチLambda関数名（動作確認・手動実行時に使用）"
  value       = aws_lambda_function.daily_notifier.function_name
}
