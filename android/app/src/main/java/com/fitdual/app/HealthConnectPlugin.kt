package com.fitdual.app

import android.content.Intent
import android.net.Uri
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

@CapacitorPlugin(name = "HealthSync")
class HealthConnectPlugin : Plugin() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val requiredPermissions = setOf(
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class),
        HealthPermission.getReadPermission(TotalCaloriesBurnedRecord::class),
        HealthPermission.getReadPermission(ExerciseSessionRecord::class)
    )

    @PluginMethod
    fun syncToday(call: PluginCall) {
        val status = HealthConnectClient.getSdkStatus(context, "com.google.android.apps.healthdata")
        if (status == HealthConnectClient.SDK_UNAVAILABLE) {
            call.reject("이 기기에서는 Health Connect(삼성 헬스 연동)를 지원하지 않습니다.")
            return
        }
        if (status == HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
            val res = JSObject()
            res.put("status", "install_required")
            call.resolve(res)
            return
        }

        val client = HealthConnectClient.getOrCreate(context)
        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (!granted.containsAll(requiredPermissions)) {
                    val contract = PermissionController.createRequestPermissionResultContract()
                    val permIntent = contract.createIntent(context, requiredPermissions)
                    activity.runOnUiThread {
                        startActivityForResult(call, permIntent, "onHealthPermissionResult")
                    }
                    return@launch
                }

                val data = readTodayAggregates(client)
                call.resolve(data)
            } catch (e: Exception) {
                call.reject("삼성 헬스(Health Connect) 동기화 오류: ${e.message}")
            }
        }
    }

    @ActivityCallback
    private fun onHealthPermissionResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val client = HealthConnectClient.getOrCreate(context)
        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (granted.isEmpty()) {
                    val res = JSObject()
                    res.put("status", "permission_denied")
                    call.resolve(res)
                    return@launch
                }
                val data = readTodayAggregates(client)
                call.resolve(data)
            } catch (e: Exception) {
                call.reject("권한 확인 후 동기화 실패: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun openHealthConnect(call: PluginCall) {
        try {
            val intent = Intent("androidx.health.ACTION_HEALTH_CONNECT_SETTINGS")
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            call.resolve()
        } catch (e: Exception) {
            try {
                val storeIntent = Intent(
                    Intent.ACTION_VIEW,
                    Uri.parse("market://details?id=com.google.android.apps.healthdata")
                )
                storeIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(storeIntent)
                call.resolve()
            } catch (e2: Exception) {
                call.reject("Health Connect 설정을 열 수 없습니다.")
            }
        }
    }

    private suspend fun readTodayAggregates(client: HealthConnectClient): JSObject {
        val zone = ZoneId.systemDefault()
        val startOfDay = LocalDate.now(zone).atStartOfDay(zone).toInstant()
        val now = Instant.now()

        val response = client.aggregate(
            AggregateRequest(
                metrics = setOf(
                    StepsRecord.COUNT_TOTAL,
                    ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL,
                    TotalCaloriesBurnedRecord.ENERGY_TOTAL,
                    ExerciseSessionRecord.EXERCISE_DURATION_TOTAL
                ),
                timeRangeFilter = TimeRangeFilter.between(startOfDay, now)
            )
        )

        val steps = response[StepsRecord.COUNT_TOTAL] ?: 0L
        val activeKcal = response[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.inKilocalories?.toInt() ?: 0
        val totalKcal = response[TotalCaloriesBurnedRecord.ENERGY_TOTAL]?.inKilocalories?.toInt() ?: 0
        val exerciseDuration = response[ExerciseSessionRecord.EXERCISE_DURATION_TOTAL]
        val exerciseMinutes = exerciseDuration?.toMinutes()?.toInt() ?: 0

        val res = JSObject()
        res.put("status", "ok")
        res.put("steps", steps)
        res.put("activeCaloriesKcal", activeKcal)
        res.put("totalCaloriesKcal", totalKcal)
        res.put("exerciseMinutes", exerciseMinutes)
        res.put("syncedAt", now.toString())
        return res
    }
}
